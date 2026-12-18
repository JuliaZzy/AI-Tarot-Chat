"""Short polling requests keep AI operations within mini-app network timeouts."""
import asyncio
import json
import time
import uuid
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ValidationError
from app.api import readings, spreads
from app.core.deps import current_user, limited_user
from app.core.runtime import get_runtime
from app.core.tasks import spawn
from app.db.models import User
from app.domain.errors import AppError
from app.schemas.api import ReadingCompatIn, ReadingIn, RecommendIn, ResumeIn

router = APIRouter(prefix='/client-jobs', tags=['client-jobs'])


async def _stream_follow(user, session_id, payload: ReadingIn, db, key: str, store):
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
        await store.set_json(key, {"status": "pending", "partial": partial, "reset": resets}, 600)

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
    await publish(True)
    return {"content": partial, "session_id": str(session_id), "reading_id": reading_id}


class JobIn(BaseModel):
    operation: Literal['recommend', 'resume', 'reading', 'followup']
    payload: dict
    resource_id: uuid.UUID | None = None


@router.post('', status_code=202)
async def start_job(body: JobIn, user: User = Depends(limited_user)):
    models = {'recommend': RecommendIn, 'resume': ResumeIn, 'reading': ReadingCompatIn, 'followup': ReadingIn}
    if body.operation in ('resume', 'followup') and body.resource_id is None:
        raise HTTPException(422, '缺少会话或推荐标识')
    try:
        payload = models[body.operation].model_validate({**body.payload, 'stream': False})
    except ValidationError:
        raise HTTPException(422, '请求内容不合法') from None
    runtime = get_runtime()
    lock = f'client-job-active:{user.id}'
    if not await runtime.store.set_nx(lock, '1', 240):
        raise HTTPException(409, '上一条请求仍在处理中，请稍候')
    job_id = uuid.uuid4()
    key = f'client-job:{user.id}:{job_id}'
    await runtime.store.set_json(key, {'status': 'pending'}, 600)

    async def run():
        result = {'status': 'error', 'code': 503, 'detail': '请求未完成，请重试'}
        try:
            async with asyncio.timeout(210), runtime.session_factory() as db:
                owner = await db.get(User, user.id)
                if owner is None:
                    raise HTTPException(401, '登录已失效')
                if body.operation == 'recommend':
                    value = await spreads.recommend(payload, owner)
                elif body.operation == 'resume':
                    value = await spreads.resume(str(body.resource_id), payload, owner)
                elif body.operation == 'reading':
                    value = await readings.read_saved(payload, owner, db)
                else:
                    value = await _stream_follow(owner, body.resource_id, payload, db, key, runtime.store)
                result = {'status': 'done', 'result': value}
        except HTTPException as error:
            result = {'status': 'error', 'code': error.status_code, 'detail': error.detail}
        except AppError as error:
            result = {'status': 'error', 'code': error.status, 'detail': error.message}
        except TimeoutError:
            result['detail'] = '模型响应超时，请稍后重试'
        except Exception:
            pass
        finally:
            await runtime.store.set_json(key, result, 600)
            await runtime.store.delete(lock)

    spawn(run())
    return {'job_id': str(job_id)}


@router.get('/{job_id}')
async def poll_job(job_id: uuid.UUID, user: User = Depends(current_user)):
    result = await get_runtime().store.get_json(f'client-job:{user.id}:{job_id}')
    if result is None:
        raise HTTPException(404, '请求不存在或已过期')
    return result
