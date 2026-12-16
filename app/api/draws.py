import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import current_user, get_db
from app.core.runtime import get_runtime
from app.db.models import User
from app.domain.draw_session import DrawSession
from app.domain.errors import AppError, DrawError
from app.domain.spreads import SPREADS, ask_date
from app.domain.validate import order_cards, validate_draw
from app.llm.prompting import present_card, present_cards, resolve_cards
from app.memory.repository import get_or_create_active_session, get_session, save_picked_draw
from app.memory.service import kick_idle_memory
from app.schemas.api import CutIn, DrawIn, ManualDrawIn, PickIn

router = APIRouter(tags=["draws"])


def _service() -> DrawSession:
    return DrawSession(get_runtime().store)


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


async def _persist(db, data: dict, user: User, method: str):
    return await save_picked_draw(
        db,
        draw_id=uuid.UUID(data["draw_id"]) if "draw_id" in data else uuid.uuid4(),
        user_id=user.id,
        session_id=uuid.UUID(data["session_id"]),
        spread_id=data["spread_id"],
        question=data["question"],
        method=method,
        cards=data["cards"],
        significator=data.get("significator"),
        intent=data.get("intent"),
    )


@router.post("/draws")
async def start_draw(body: DrawIn, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)):
    question = body.question.strip()
    if not question:
        raise HTTPException(400, "请输入问题")
    session = await _session_for_draw(db, user, body.session_id)
    try:
        return await _service().create(
            user_id=str(user.id),
            session_id=str(session.id),
            spread_id=_spread_id(body),
            question=question,
            intent=body.intent,
            shuffle=body.shuffle,
        )
    except DrawError as exc:
        raise HTTPException(exc.status, exc.message) from exc


@router.post("/draws/{draw_id}/shuffle")
async def shuffle(draw_id: str, user: User = Depends(current_user)):
    try:
        return await _service().shuffle(draw_id, str(user.id))
    except DrawError as exc:
        raise HTTPException(exc.status, exc.message) from exc


@router.post("/draws/{draw_id}/cut")
async def cut(draw_id: str, body: CutIn, user: User = Depends(current_user)):
    try:
        result = await _service().cut(draw_id, str(user.id), body.position)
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
    user: User = Depends(current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        data = await _service().pick(draw_id, str(user.id), body.numbers)
    except DrawError as exc:
        raise HTTPException(exc.status, exc.message) from exc
    if data["state"] != "picked":
        return {
            "state": "picking",
            "draw_id": draw_id,
            "picked_count": len(data["cards"]),
            "total": len(SPREADS[data["spread_id"]].positions),
            "numbers": data.get("used_numbers") or [],
        }
    data["draw_id"] = draw_id
    row = await _persist(db, data, user, "online")
    presented = present_cards(resolve_cards(data["spread_id"], data["cards"], ask_date(row.created_at)))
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
