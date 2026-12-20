"""Background AI jobs with resumable SSE snapshots and a legacy status endpoint."""
import asyncio
import json
import time
import uuid
from contextlib import aclosing
from typing import Literal

import structlog
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, ValidationError
from sse_starlette.sse import EventSourceResponse

from app.api import readings, spreads
from app.core.config import get_settings
from app.core.deps import current_user, jwt_user_id
from app.core.runtime import get_runtime
from app.core.tasks import spawn
from app.db.models import User
from app.domain.errors import AppError
from app.llm.guard import strip_care_marker
from app.llm.text import address_reader
from app.schemas.api import ReadingCompatIn, ReadingIn, RecommendIn, ResumeIn

log = structlog.get_logger()
router = APIRouter(prefix='/client-jobs', tags=['client-jobs'])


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


async def _stream_follow(user, session_id, payload: ReadingIn, db, update):
    partial = ""
    resets = 0
    reading_id = None
    last = 0.0

    async def publish(force=False):
        nonlocal last
        now = time.monotonic()
        if not force and now - last < 0.12:
            return
        last = now
        await update(_preview(partial), resets)

    async for event in readings.follow_events(user, session_id, payload.question, payload.draw_id, db):
        name = event["event"]
        data = json.loads(event["data"] or "{}")
        if name == "token":
            partial += data.get("t") or ""
            await publish()
        elif name == "reset":
            partial = ""
            resets += 1
            await publish(True)
        elif name == "replace":
            partial = data.get("t") or ""
            await publish(True)
        elif name == "meta" and data.get("reading_id"):
            reading_id = data["reading_id"]
        elif name == "error":
            raise HTTPException(503, data.get("message") or "解读失败，可重试")
    return {"content": partial, "session_id": str(session_id), "reading_id": reading_id}


class JobIn(BaseModel):
    operation: Literal['recommend', 'resume', 'reading', 'followup']
    payload: dict
    resource_id: uuid.UUID | None = None
    request_id: str | None = Field(default=None, min_length=8, max_length=80)


@router.post('', status_code=202)
async def start_job(body: JobIn, user_id: uuid.UUID = Depends(jwt_user_id)):
    started = time.monotonic()
    models = {'recommend': RecommendIn, 'resume': ResumeIn, 'reading': ReadingCompatIn, 'followup': ReadingIn}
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
    lock = f'client-job-active:{user_id}'
    key = f'client-job:{user_id}:{job_id}'
    status = await runtime.store.reserve_job(str(user_id), str(job_id), get_settings().rate_limit_per_minute)
    if status == 'existing':
        return {'job_id': str(job_id)}
    if status == 'limited':
        raise HTTPException(429, '请求过于频繁，请稍后再试')
    if status == 'busy':
        raise HTTPException(409, '上一条请求仍在处理中，请稍候')
    log.info('job_accepted', job_id=str(job_id), operation=body.operation,
             elapsed_ms=round((time.monotonic() - started) * 1000))

    async def run():
        structlog.contextvars.bind_contextvars(job_id=str(job_id))
        revision = 0
        reset = 0

        async def update(partial, resets):
            nonlocal revision, reset
            reset = resets
            revision += 1
            await runtime.store.publish_json(key, {
                'status': 'pending', 'partial': partial, 'reset': reset, 'revision': revision,
            }, 600)

        result = {'status': 'error', 'code': 503, 'detail': '请求未完成，请重试'}
        try:
            async with asyncio.timeout(210), runtime.session_factory() as db:
                async with runtime.session_factory() as lookup:
                    owner = await lookup.get(User, user_id)
                log.info('job_user_checked', job_id=str(job_id), elapsed_ms=round((time.monotonic() - started) * 1000))
                if owner is None:
                    raise HTTPException(401, '登录已失效')
                if body.operation == 'recommend':
                    value = await spreads.recommend(payload, owner)
                elif body.operation == 'resume':
                    value = await spreads.resume(str(body.resource_id), payload, owner)
                elif body.operation == 'reading':
                    value = await readings.read_saved(payload, owner, db)
                else:
                    value = await _stream_follow(owner, body.resource_id, payload, db, update)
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
            if body.operation == 'followup' and (reset or result['status'] == 'done'):
                result['reset'] = reset
            log.info('job_finished', job_id=str(job_id), status=result['status'],
                     elapsed_ms=round((time.monotonic() - started) * 1000))
            try:
                await runtime.store.publish_json(key, result, 600)
            finally:
                await runtime.store.delete(lock)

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
    initial = await store.get_json(key)
    if initial is None:
        raise HTTPException(404, '请求不存在或已过期')
    return EventSourceResponse(_events(store, key, initial), ping=8)


@router.get('/{job_id}')
async def poll_job(job_id: uuid.UUID, user: User = Depends(current_user)):
    result = await get_runtime().store.get_json(f'client-job:{user.id}:{job_id}')
    if result is None:
        raise HTTPException(404, '请求不存在或已过期')
    return result
