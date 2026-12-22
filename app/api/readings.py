import json
import uuid
from datetime import date

import structlog
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sse_starlette.sse import EventSourceResponse

from app.core.deps import get_db, limited_user
from app.core.runtime import get_runtime
from app.core.tasks import spawn
from app.db.models import User
from app.domain.errors import AppError
from app.llm.prompting import card_brief, resolve_cards
from app.llm.tracing import graph_config
from app.memory.online_draws import cached_pick
from app.memory.repository import get_draw, get_reading, get_session, wait_for_draw
from app.memory.service import summarize_turn
from app.schemas.api import ReadingCompatIn, ReadingIn

log = structlog.get_logger()
router = APIRouter(tags=["readings"])


def _inputs(user_id: str, session_id: str, question: str, draw_id: str | None, *, follow: bool = False, online_pick: dict | None = None) -> dict:
    return {
        "user_id": user_id,
        "session_id": session_id,
        "question": question,
        "draw_id": draw_id,
        "follow": follow,
        "online_pick": online_pick,
    }


def _schedule(result: dict, session_id: str, user_id: str) -> None:
    if result.get("risk") == "crisis" or not result.get("answer"):
        return
    draw = result.get("draw")
    brief = ""
    if draw:
        raw = draw.get("anchor")
        anchor = date.fromisoformat(str(raw)[:10]) if raw else None
        brief = card_brief(resolve_cards(draw["spread_id"], draw["cards"], anchor))
    spawn(summarize_turn(session_id, user_id, result.get("question") or "", result["answer"], brief))


async def _json_reading(
    user: User,
    session_id: uuid.UUID,
    question: str,
    draw_id: uuid.UUID | None,
    *,
    follow: bool = False,
    online_pick: dict | None = None,
) -> dict:
    try:
        result = await _run(user, session_id, question, draw_id, follow=follow, online_pick=online_pick)
    except AppError as exc:
        raise HTTPException(exc.status, exc.message) from exc
    except Exception as exc:
        log.warning("reading_failed", session_id=str(session_id))
        raise HTTPException(503, "无法连接模型服务，请确认 API 地址和密钥。") from exc
    return {
        "content": result.get("answer", ""),
        "reading_id": result.get("reading_id"),
        "session_id": str(session_id),
    }


async def _run(
    user: User,
    session_id: uuid.UUID,
    question: str,
    draw_id: uuid.UUID | None,
    *,
    follow: bool = False,
    online_pick: dict | None = None,
    on_section=None,
    on_follow=None,
) -> dict:
    runtime = get_runtime()
    config = graph_config(
        thread_id=str(session_id),
        user_id=str(user.id),
        session_id=str(session_id),
        name="reading",
    )
    inputs = _inputs(str(user.id), str(session_id), question, str(draw_id) if draw_id else None,
                     follow=follow, online_pick=online_pick)
    if on_section is None and on_follow is None:
        result = await runtime.reading_graph.ainvoke(inputs, config)
    else:
        result = {}
        async for mode, data in runtime.reading_graph.astream(inputs, config, stream_mode=["custom", "values"]):
            if mode == "values":
                result = data
                # Generation has validated the full answer. Persistence still
                # owns the reading id and the transition to done.
                if on_follow and data.get("answer") and not data.get("reading_id"):
                    on_follow({"type": "validated", "t": data["answer"]})
            elif mode == "custom" and on_follow:
                on_follow(data)
            elif mode == "custom" and on_section and data.get("type") == "section":
                await on_section(data["index"], data["text"])
        if not result.get("reading_id"):
            raise HTTPException(503, "解读未保存")
    _schedule(result, str(session_id), str(user.id))
    return result


async def _stream(
    user: User,
    session_id: uuid.UUID,
    question: str,
    draw_id: uuid.UUID | None,
    *,
    follow: bool = False,
    online_pick: dict | None = None,
):
    runtime = get_runtime()
    config = graph_config(
        thread_id=str(session_id),
        user_id=str(user.id),
        session_id=str(session_id),
        name="reading",
    )
    yield {"event": "meta", "data": json.dumps({"session_id": str(session_id)})}
    answer = ""
    risk = "ok"
    reading_id = None
    draw = None
    try:
        async for mode, payload in runtime.reading_graph.astream(
            _inputs(str(user.id), str(session_id), question, str(draw_id) if draw_id else None, follow=follow, online_pick=online_pick),
            config,
            stream_mode=["custom", "updates"],
        ):
            if mode == "custom" and isinstance(payload, dict) and payload.get("type") == "token":
                yield {"event": "token", "data": json.dumps({"t": payload.get("t", "")}, ensure_ascii=False)}
            elif mode == "custom" and isinstance(payload, dict) and payload.get("type") == "reset":
                yield {"event": "reset", "data": "{}"}
            elif mode == "custom" and isinstance(payload, dict) and payload.get("type") == "replace":
                yield {"event": "replace", "data": json.dumps({"t": payload.get("t", "")}, ensure_ascii=False)}
            elif mode == "updates" and isinstance(payload, dict):
                generated = payload.get("generate") or payload.get("crisis_reply") or {}
                if generated.get("answer"):
                    answer = generated["answer"]
                if payload.get("crisis_reply"):
                    risk = "crisis"
                persisted = payload.get("persist") or {}
                if persisted:
                    reading_id = persisted.get("reading_id")
                    risk = persisted.get("risk", risk)
                    answer = persisted.get("answer") or answer
                loaded = payload.get("load_context") or {}
                if loaded.get("draw"):
                    draw = loaded["draw"]
        if reading_id:
            yield {"event": "meta", "data": json.dumps({"reading_id": reading_id})}
        yield {"event": "done", "data": "{}"}
        _schedule({"risk": risk, "answer": answer, "question": question, "draw": draw}, str(session_id), str(user.id))
    except AppError as exc:
        yield {"event": "error", "data": json.dumps({"message": exc.message, "code": exc.status}, ensure_ascii=False)}
    except Exception:
        log.warning("reading_stream_failed", session_id=str(session_id))
        yield {"event": "error", "data": json.dumps({"message": "解读失败，可重试"}, ensure_ascii=False)}


@router.post("/readings")
async def read_saved(body: ReadingCompatIn, user: User = Depends(limited_user), db: AsyncSession = Depends(get_db)):
    return await run_saved(body, user, db)


async def run_saved(body: ReadingCompatIn, user: User, db: AsyncSession, *, on_section=None):
    try:
        draw_id = uuid.UUID(body.draw_id)
    except ValueError as exc:
        raise HTTPException(404, "抽牌已过期或不存在") from exc
    snapshot = await cached_pick(user.id, draw_id)
    if snapshot:
        session_id, question = uuid.UUID(snapshot["session_id"]), snapshot["question"]
    else:
        draw = await wait_for_draw(db, draw_id, user.id)
        if draw is None:
            raise HTTPException(409, "请先完成抽牌")
        session_id, question = draw.session_id, draw.question
    await db.close()  # Do not pin a pooled connection during generation.
    return await run_picked(user, session_id, question, draw_id, snapshot=snapshot, on_section=on_section)


async def run_picked(user: User, session_id: uuid.UUID, question: str, draw_id: uuid.UUID,
                     *, snapshot: dict | None = None, on_section=None):
    try:
        result = await _run(user, session_id, question, draw_id, online_pick=snapshot, on_section=on_section)
    except HTTPException:
        raise
    except AppError as exc:
        raise HTTPException(exc.status, exc.message) from exc
    except Exception as exc:
        log.warning("reading_failed", draw_id=str(draw_id))
        raise HTTPException(503, "无法连接模型服务，请确认 API 地址和密钥。") from exc
    return {"content": result.get("answer", ""), "reading_id": result.get("reading_id")}


@router.post("/sessions/{session_id}/readings")
async def read_draw(
    session_id: uuid.UUID,
    body: ReadingIn,
    user: User = Depends(limited_user),
    db: AsyncSession = Depends(get_db),
):
    snapshot = await cached_pick(user.id, body.draw_id) if body.draw_id else None
    if snapshot and snapshot["session_id"] != str(session_id):
        raise HTTPException(404, "抽牌不存在")
    if not (snapshot and snapshot["fresh_session"]) and await get_session(db, session_id, user.id) is None:
        raise HTTPException(404, "会话不存在")
    question = body.question.strip()
    if snapshot:
        question = question or snapshot["question"]
    elif body.draw_id is not None:
        draw = await wait_for_draw(db, body.draw_id, user.id)
        if draw is None or draw.session_id != session_id:
            raise HTTPException(404, "抽牌不存在")
        question = question or draw.question
    await db.close()
    if not question:
        raise HTTPException(400, "请输入问题")
    if not body.stream:
        return await _json_reading(user, session_id, question, body.draw_id, online_pick=snapshot)
    return EventSourceResponse(_stream(user, session_id, question, body.draw_id, online_pick=snapshot))


async def run_follow_job(user: User, session_id: uuid.UUID, question: str, draw_id: uuid.UUID | None, on_follow):
    question = question.strip()
    if not question:
        raise HTTPException(400, "请输入问题")
    # load_context checks ownership before loading any history or calling the model.
    result = await _run(user, session_id, question, draw_id, follow=True, on_follow=on_follow)
    return {"content": result["answer"], "session_id": str(session_id), "reading_id": result["reading_id"]}


@router.post("/sessions/{session_id}/followups")
async def follow_up(
    session_id: uuid.UUID,
    body: ReadingIn,
    user: User = Depends(limited_user),
    db: AsyncSession = Depends(get_db),
):
    if await get_session(db, session_id, user.id) is None:
        raise HTTPException(404, "会话不存在")
    question = body.question.strip()
    if not question:
        raise HTTPException(400, "请输入问题")
    await db.close()
    if not body.stream:
        return await _json_reading(user, session_id, question, body.draw_id, follow=True)
    return EventSourceResponse(_stream(user, session_id, question, body.draw_id, follow=True))


@router.post("/readings/{reading_id}/regenerate")
async def regenerate(reading_id: uuid.UUID, user: User = Depends(limited_user), db: AsyncSession = Depends(get_db)):
    found = await get_reading(db, reading_id, user.id)
    if found is None:
        raise HTTPException(404, "解读不存在")
    reading, _session = found
    if reading.draw_id is None:
        raise HTTPException(400, "这次解读没有对应的抽牌")
    draw = await get_draw(db, reading.draw_id, user.id)
    if draw is None:
        raise HTTPException(404, "抽牌不存在")
    await db.close()
    return EventSourceResponse(_stream(user, draw.session_id, draw.question, draw.id))
