"""Background AI jobs with resumable SSE, long polling and immediate snapshots."""
import asyncio
import json
import time
import uuid
from contextlib import aclosing
from typing import Literal

import structlog
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field, ValidationError
from redis.exceptions import ConnectionError as RedisConnectionError, TimeoutError as RedisTimeoutError
from sse_starlette.sse import EventSourceResponse

from app.api import draws, readings, spreads
from app.core.config import get_settings
from app.core.deps import current_user, jwt_user_id
from app.core.runtime import get_runtime
from app.core.tasks import spawn
from app.db.models import User
from app.domain.errors import AppError
from app.llm.guard import strip_care_marker
from app.llm.text import address_reader
from app.schemas.api import ManualDrawIn, ReadingCompatIn, ReadingIn, RecommendIn, ResumeIn

log = structlog.get_logger()
router = APIRouter(prefix='/client-jobs', tags=['client-jobs'])
LONG_POLL_SECONDS = 8  # Leave room for transport within the client's 15 s cloud call.


def _preview(text: str) -> str:
    """Keep internal markers and incomplete forms of address out of the stream."""
    if "[关怀]".startswith(text.lstrip()):
        return ""
    text = strip_care_marker(text)
    for prefix in ("该用", "此用", "该", "此", "用"):
        if text.endswith(prefix):
            text = text[:-len(prefix)]
            break
    return address_reader(text)


async def _stream_follow(user, session_id, payload: ReadingIn, update):
    partial = ""
    resets = 0
    published = ""

    def receive(event):
        nonlocal partial, published, resets
        name = event["type"]
        if name == "reset":
            resets += 1
            update(published, resets)
            return
        if resets:  # Keep a rewrite private until the saved result replaces the draft.
            return
        if name == "token":
            chunk = event["t"]
            partial += chunk
            if "\n" not in chunk:
                return
            closed = _preview(partial[:partial.rfind("\n") + 1])
        elif name == "validated":
            # A newline closes the final paragraph for existing clients too.
            closed = event["t"].rstrip() + "\n"
        else:
            return
        if closed.rstrip() != published.rstrip():
            published = closed
            update(closed, resets)

    return await readings.run_follow_job(user, session_id, payload.question, payload.draw_id, receive)


async def _finish_job(store, owner, job_id, result):
    # Replaying this atomic SET + conditional unlock is safe even when Redis
    # committed the first attempt but the acknowledgement was lost.
    for attempt in range(3):
        try:
            await store.finish_job(owner, job_id, result)
            return
        except (RedisConnectionError, RedisTimeoutError) as exc:
            log.warning("job_finish_failed", job_id=job_id, attempt=attempt + 1, error=type(exc).__name__)
            if attempt == 2:
                raise
            await asyncio.sleep(0.2 * (attempt + 1))


class JobIn(BaseModel):
    operation: Literal['recommend', 'resume', 'reading', 'manual_reading', 'followup']
    payload: dict
    resource_id: uuid.UUID | None = None
    request_id: str | None = Field(default=None, min_length=8, max_length=80)
    staged: bool = False


@router.post('', status_code=202)
async def start_job(body: JobIn, user_id: uuid.UUID = Depends(jwt_user_id)):
    started = time.monotonic()
    models = {'recommend': RecommendIn, 'resume': ResumeIn, 'reading': ReadingCompatIn,
              'manual_reading': ManualDrawIn, 'followup': ReadingIn}
    if body.operation in ('resume', 'followup') and body.resource_id is None:
        raise HTTPException(422, '缺少会话或推荐标识')
    try:
        payload = models[body.operation].model_validate({**body.payload, 'stream': False})
    except ValidationError:
        raise HTTPException(422, '请求内容不合法') from None
    runtime = get_runtime()
    # A transport retry keeps its request_id. Only the first acceptance
    # schedules inference. The background worker verifies the user in SQL.
    job_id = uuid.uuid5(user_id, body.request_id) if body.request_id else uuid.uuid4()
    key = f'client-job:{user_id}:{job_id}'
    # Keep the draw in the existing snapshot from acceptance through the last
    # preview. Only initial readings can be resumed via a draw's history.
    initial = {'status': 'pending'}
    manual_id = uuid.uuid4() if body.operation == 'manual_reading' else None
    if manual_id:
        initial['draw_id'] = str(manual_id)
    elif body.operation == 'reading':
        try:
            initial['draw_id'] = str(uuid.UUID(payload.draw_id))
        except ValueError:
            pass  # run_saved returns the existing 404 job event for invalid ids.
    reserving = time.monotonic()
    status = await runtime.store.reserve_job(str(user_id), str(job_id), get_settings().rate_limit_per_minute,
                                             initial=initial)
    if status == 'existing':
        return {'job_id': str(job_id)}
    if status == 'limited':
        raise HTTPException(429, '请求过于频繁，请稍后再试')
    if status == 'busy':
        raise HTTPException(409, '上一条请求仍在处理中，请稍候')
    log.info('job_accepted', job_id=str(job_id), operation=body.operation,
             reserve_ms=round((time.monotonic() - reserving) * 1000),
             elapsed_ms=round((time.monotonic() - started) * 1000))

    async def run():
        structlog.contextvars.bind_contextvars(job_id=str(job_id), operation=body.operation)
        revision = 0
        reset = 0
        sections = []

        async def publish_section(index, text):
            if index != len(sections):
                return
            sections.append(text)
            # Cumulative so a late subscriber gets every finished block.
            await runtime.store.publish_json(key, {
                **initial, 'sections': list(sections), 'revision': len(sections),
            }, 600)

        # Only one preview write in flight. Later paragraphs are cumulative,
        # so a slow tunnel needs just the newest snapshot when it catches up.
        latest = None
        writer = None

        async def publish_previews(snapshot):
            nonlocal latest
            while snapshot is not None:
                sent = time.monotonic()
                try:
                    await runtime.store.publish_json(key, snapshot, 600)
                except (RedisConnectionError, RedisTimeoutError) as exc:
                    log.warning('follow_preview_failed', revision=snapshot['revision'], error=type(exc).__name__)
                else:
                    log.info('follow_preview_sent', revision=snapshot['revision'],
                             redis_ms=round((time.monotonic() - sent) * 1000))
                snapshot, latest = latest, None

        def update(partial, resets):
            nonlocal revision, reset, latest, writer
            reset = resets
            revision += 1
            snapshot = {'status': 'pending', 'partial': partial, 'reset': reset, 'revision': revision}
            log.info('follow_preview_ready', revision=revision, reset=reset, chars=len(partial),
                     elapsed_ms=round((time.monotonic() - started) * 1000))
            if writer is None or writer.done():
                writer = spawn(publish_previews(snapshot))
            else:
                latest = snapshot

        result = {'status': 'error', 'code': 503, 'detail': '请求未完成，请重试'}
        try:
            async with asyncio.timeout(210), runtime.session_factory() as db:
                checking = time.monotonic()
                async with runtime.session_factory() as lookup:
                    owner = await lookup.get(User, user_id)
                log.info('job_user_checked', job_id=str(job_id), lookup_ms=round((time.monotonic() - checking) * 1000),
                         elapsed_ms=round((time.monotonic() - started) * 1000))
                if owner is None:
                    raise HTTPException(401, '登录已失效')
                if body.operation in ('recommend', 'resume'):
                    recommending = time.monotonic()
                    if body.operation == 'recommend':
                        value = await spreads.recommend(payload, owner)
                    else:
                        value = await spreads.resume(str(body.resource_id), payload, owner)
                    log.info('recommend_finished', status=value['status'], rec_id=value['rec_id'],
                             elapsed_ms=round((time.monotonic() - recommending) * 1000))
                elif body.operation == 'reading':
                    value = await readings.run_saved(payload, owner, db,
                                                     on_section=publish_section if body.staged else None)
                elif body.operation == 'manual_reading':
                    # One worker owns both steps, independent of the SSE subscriber.
                    draw = await draws.create_manual_draw(payload, owner, db, draw_id=manual_id)
                    await db.close()
                    value = await readings.run_picked(owner, draw.session_id, draw.question, draw.id,
                                                      on_section=publish_section if body.staged else None)
                    value.update(draw_id=str(draw.id), session_id=str(draw.session_id))
                else:
                    value = await _stream_follow(owner, body.resource_id, payload, update)
                result = {'status': 'done', 'result': value}
        except HTTPException as error:
            result = {'status': 'error', 'code': error.status_code, 'detail': error.detail}
        except AppError as error:
            result = {'status': 'error', 'code': error.status, 'detail': error.message}
        except TimeoutError:
            log.warning('job_timeout', job_id=str(job_id), operation=body.operation)
            result['detail'] = '请求处理超时，请稍后重试'
        except Exception as exc:
            log.warning('job_failed', job_id=str(job_id), operation=body.operation, error=type(exc).__name__)
        finally:
            if writer is not None and not writer.done():
                writer.cancel()
                await asyncio.gather(writer, return_exceptions=True)
            if body.operation == 'followup' and (reset or result['status'] == 'done'):
                result['reset'] = reset
            finishing = time.monotonic()
            await _finish_job(runtime.store, str(user_id), str(job_id), result)
            log.info('job_finished', job_id=str(job_id), status=result['status'],
                     finish_ms=round((time.monotonic() - finishing) * 1000),
                     elapsed_ms=round((time.monotonic() - started) * 1000))

    spawn(run())
    return {'job_id': str(job_id)}


async def _events(store, key, initial):
    # Each notification contains the full state. Reconnecting only needs the
    # latest one. An older publication may be queued behind the initial GET.
    def event(state):
        return {'event': 'state', 'data': json.dumps(state, ensure_ascii=True)}

    yield event(initial)
    if initial['status'] != 'pending':
        return
    revision = initial.get('revision', 0)
    try:
        async with asyncio.timeout(220), aclosing(store.watch_json(key)) as states:
            async for state in states:
                if state is None:
                    break
                if state['status'] != 'pending':
                    yield event(state)
                    return
                if state.get('revision', 0) > revision:
                    revision = state['revision']
                    yield event(state)
    except TimeoutError:
        pass
    yield event({'status': 'error', 'detail': '等待结果超时，请稍后查看历史记录'})


@router.get('/{job_id}/events')
async def job_events(job_id: uuid.UUID, user_id: uuid.UUID = Depends(jwt_user_id)):
    # Scope the subscription to the verified owner without holding a DB session
    # open for the life of the connection.
    key = f'client-job:{user_id}:{job_id}'
    store = get_runtime().store
    started = time.monotonic()
    initial = await store.get_json(key)
    if initial is None:
        raise HTTPException(404, '请求不存在或已过期')
    log.info('job_sse_snapshot', job_id=str(job_id), status=initial['status'],
             redis_ms=round((time.monotonic() - started) * 1000))
    return EventSourceResponse(_events(store, key, initial), ping=8)


@router.get('/{job_id}/wait')
async def wait_job(job_id: uuid.UUID, response: Response, after: int = Query(0, ge=0),
                   user_id: uuid.UUID = Depends(jwt_user_id)):
    """Wait for a newer cumulative snapshot or replay the terminal state."""
    key = f'client-job:{user_id}:{job_id}'
    store = get_runtime().store
    started = time.monotonic()
    response.headers['Cache-Control'] = 'no-store'
    latest = None
    # watch_json subscribes before reading the current snapshot. Updates between
    # calls are replayed, even if the worker has already finished on another replica.
    try:
        async with asyncio.timeout(LONG_POLL_SECONDS), aclosing(store.watch_json(key)) as states:
            async for state in states:
                if state is None:
                    raise HTTPException(404, '请求不存在或已过期')
                if state['status'] != 'pending' or state.get('revision', 0) > after:
                    latest = state
                    break
                if latest is None or state.get('revision', 0) > latest.get('revision', 0):
                    latest = state
    except TimeoutError:
        # A quiet job is a successful poll. The client keeps the same cursor.
        pass
    if latest is None:
        raise HTTPException(503, '暂时无法读取任务进度')
    log.info('job_wait_snapshot', job_id=str(job_id), status=latest['status'], after=after,
             revision=latest.get('revision'), elapsed_ms=round((time.monotonic() - started) * 1000))
    return latest


@router.get('/{job_id}')
async def poll_job(job_id: uuid.UUID, user: User = Depends(current_user)):
    result = await get_runtime().store.get_json(f'client-job:{user.id}:{job_id}')
    if result is None:
        raise HTTPException(404, '请求不存在或已过期')
    return result
