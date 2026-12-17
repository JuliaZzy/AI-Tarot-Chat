import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import current_user, get_db, jwt_user_id
from app.core.runtime import get_runtime
from app.core.tasks import spawn
from app.db.models import User
from app.domain.draw_session import DrawSession
from app.domain.errors import AppError, DrawError
from app.domain.spreads import SPREADS, ask_date
from app.domain.validate import order_cards, validate_draw
from app.llm.prompting import present_card, present_cards, resolve_cards
from app.memory.repository import (
    ensure_draw_session,
    get_or_create_active_session,
    get_session,
    save_picked_draw,
)
from app.memory.service import kick_idle_memory
from app.schemas.api import CutIn, DrawIn, ManualDrawIn, PickIn, ShuffleIn

router = APIRouter(tags=["draws"])
_session = DrawSession()


async def _session_for_draw(db: AsyncSession, user: User, session_id: uuid.UUID | None):
    await kick_idle_memory(user.id)
    if session_id is None:
        return await get_or_create_active_session(db, user.id)
    session = await get_session(db, session_id, user.id)
    if session is None:
        raise HTTPException(404, "会话不存在")
    return session


def _spread_id(body: DrawIn) -> str:
    if not body.spread_id or body.spread_id not in SPREADS:
        raise HTTPException(400, "请选择牌阵")
    return body.spread_id


async def _persist_online(user_id: uuid.UUID, data: dict) -> None:
    runtime = get_runtime()
    async with runtime.session_factory() as db:
        user = await db.get(User, user_id)
        if user is None:
            return
        session = await ensure_draw_session(db, uuid.UUID(data["session_id"]), user_id)
        await save_picked_draw(
            db,
            draw_id=uuid.UUID(data["draw_id"]),
            user_id=user_id,
            session_id=session.id,
            spread_id=data["spread_id"],
            question=data["question"],
            method="online",
            cards=data["cards"],
            significator=data.get("significator"),
            intent=data.get("intent"),
        )
    await kick_idle_memory(user_id)


@router.post("/draws")
async def start_draw(body: DrawIn, user_id: uuid.UUID = Depends(jwt_user_id)):
    question = body.question.strip()
    if not question:
        raise HTTPException(400, "请输入问题")
    try:
        return _session.create(
            user_id=str(user_id),
            session_id=str(body.session_id or uuid.uuid4()),
            spread_id=_spread_id(body),
            question=question,
            intent=body.intent,
            shuffle=body.shuffle,
        )
    except DrawError as exc:
        raise HTTPException(exc.status, exc.message) from exc


@router.post("/draws/{draw_id}/shuffle")
async def shuffle(draw_id: str, body: ShuffleIn, user_id: uuid.UUID = Depends(jwt_user_id)):
    try:
        return _session.shuffle(body.token, str(user_id), draw_id)
    except DrawError as exc:
        raise HTTPException(exc.status, exc.message) from exc


@router.post("/draws/{draw_id}/cut")
async def cut(draw_id: str, body: CutIn, user_id: uuid.UUID = Depends(jwt_user_id)):
    try:
        result = _session.cut(body.token, str(user_id), draw_id, body.position)
    except DrawError as exc:
        raise HTTPException(exc.status, exc.message) from exc
    significator = result.get("significator")
    if significator:
        result["significator"] = present_card(significator["card_id"], significator["orientation"])
    return result


@router.post("/draws/{draw_id}/pick")
async def pick(
    draw_id: str,
    body: PickIn,
    user_id: uuid.UUID = Depends(jwt_user_id),
):
    try:
        data = _session.pick(body.token, str(user_id), draw_id, body.numbers)
    except DrawError as exc:
        raise HTTPException(exc.status, exc.message) from exc
    if data["state"] != "picked":
        return {
            "state": "picking",
            "draw_id": draw_id,
            "picked_count": len(data["cards"]),
            "total": len(SPREADS[data["spread_id"]].positions),
            "numbers": data.get("used_numbers") or [],
            "token": data["token"],
        }
    spawn(_persist_online(user_id, {**data, "draw_id": draw_id}))
    presented = present_cards(resolve_cards(data["spread_id"], data["cards"], ask_date()))
    return {"state": "picked", "draw_id": draw_id, "cards": presented}


@router.post("/draws/manual")
async def manual(body: ManualDrawIn, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)):
    question = body.question.strip()
    if not question:
        raise HTTPException(400, "请输入问题")
    cards = [card.model_dump() for card in body.cards]
    try:
        validate_draw(body.spread_id, cards)
        cards = order_cards(body.spread_id, cards)
    except AppError as exc:
        raise HTTPException(exc.status, exc.message) from exc
    session = await _session_for_draw(db, user, body.session_id)
    draw_id = uuid.uuid4()
    row = await save_picked_draw(
        db,
        draw_id=draw_id,
        user_id=user.id,
        session_id=session.id,
        spread_id=body.spread_id,
        question=question,
        method="manual",
        cards=cards,
        intent=body.intent,
    )
    resolved = resolve_cards(body.spread_id, row.cards, ask_date(row.created_at))
    return {
        "draw_id": str(row.id),
        "session_id": str(session.id),
        "state": "picked",
        "cards": present_cards(resolved),
    }
