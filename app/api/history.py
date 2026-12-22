import uuid

from fastapi import APIRouter, Depends, HTTPException
from redis.exceptions import RedisError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import current_user, get_db
from app.core.runtime import get_runtime
from app.db.models import User
from app.domain.spreads import SPREADS, ask_date
from app.llm.prompting import present_card, present_cards, resolve_cards
from app.memory.repository import followups_for_draw, get_draw, history_revision, latest_reading_for_draw, list_draws

router = APIRouter(prefix="/history", tags=["history"])


@router.get("/revision")
async def revision(user: User = Depends(current_user), db: AsyncSession = Depends(get_db)):
    return {"revision": await history_revision(db, user.id)}


@router.get("/draws")
async def draws(user: User = Depends(current_user), db: AsyncSession = Depends(get_db), limit: int = 20):
    limit = max(1, min(limit, 100))
    rows = await list_draws(db, user.id, limit)
    payload = []
    for row in rows:
        spread = SPREADS.get(row.spread_id)
        payload.append(
            {
                "id": str(row.id),
                "session_id": str(row.session_id),
                "spread_id": row.spread_id,
                "spread_name": spread.name_zh if spread else row.spread_id,
                "question": row.question,
                "method": row.method,
                "intent": row.intent,
                "cards": present_cards(resolve_cards(row.spread_id, row.cards, ask_date(row.created_at))),
                "created_at": row.created_at.isoformat(),
            }
        )
    return {"draws": payload}


async def _pending_reading(user_id: uuid.UUID, draw_id: uuid.UUID) -> str | None:
    store = get_runtime().store
    try:
        job_id = await store.get(f"client-job-active:{user_id}")
        if job_id:
            state = await store.get_json(f"client-job:{user_id}:{job_id}")
            if state and state.get("status") == "pending" and state.get("draw_id") == str(draw_id):
                return job_id
    except (RedisError, OSError, TimeoutError):
        # An unavailable progress cache must not hide a saved reading.
        pass
    return None


@router.get("/draws/{draw_id}")
async def draw_detail(draw_id: uuid.UUID, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)):
    row = await get_draw(db, draw_id, user.id)
    if row is None:
        raise HTTPException(404, "抽牌不存在")
    reading = await latest_reading_for_draw(db, row.id)
    job_id = None
    if reading is None:
        job_id = await _pending_reading(user.id, row.id)
        if not job_id:
            # Completion commits SQL before releasing the account's active job.
            # It may have happened between the first read and the cache lookup.
            reading = await latest_reading_for_draw(db, row.id)
    spread = SPREADS.get(row.spread_id)
    return {
        "id": str(row.id),
        "session_id": str(row.session_id),
        "spread_id": row.spread_id,
        "spread_name": spread.name_zh if spread else row.spread_id,
        "question": row.question,
        "method": row.method,
        "cards": present_cards(resolve_cards(row.spread_id, row.cards, ask_date(row.created_at))),
        "significator": None
        if not row.significator
        else present_card(row.significator["card_id"], row.significator["orientation"]),
        "created_at": row.created_at.isoformat(),
        "job_id": job_id,
        "reading": None
        if reading is None
        else {"id": str(reading.id), "content": reading.content},
        "followups": await followups_for_draw(db, row),
    }
