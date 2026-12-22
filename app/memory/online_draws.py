"""Only completed, server-validated draws enter this short-lived shared cache."""
import json
import uuid
from datetime import datetime

import structlog
from redis.exceptions import RedisError

from app.core.runtime import get_runtime
from app.db.models import Draw, utcnow
from app.domain.deck_token import DECK_TTL
from app.domain.errors import PromptError
from app.domain.spreads import ask_date
from app.memory import repository as repo

log = structlog.get_logger()


def _key(user_id, draw_id):
    return f"picked:{user_id}:{draw_id}"


async def remember_pick(user_id: uuid.UUID, data: dict) -> dict:
    now = utcnow()
    snapshot = {
        "id": data["draw_id"], "user_id": str(user_id), "session_id": data["session_id"],
        "spread_id": data["spread_id"], "question": data["question"], "cards": data["cards"],
        "significator": data.get("significator"), "intent": data.get("intent"),
        "anchor": ask_date(now).isoformat(), "created_at": now.isoformat(),
        "fresh_session": data.get("fresh_session", False),
    }
    store = get_runtime().store
    key = _key(user_id, snapshot["id"])
    try:
        # Retries with the same draw id cannot overwrite the first selection.
        if not await store.set_nx(key, json.dumps(snapshot, ensure_ascii=False), DECK_TTL + 60):
            previous = await cached_pick(user_id, uuid.UUID(snapshot["id"]))
            if previous is None:
                raise PromptError("无法确认抽牌结果，请重试", 503)
            return previous
    except RedisError as exc:
        # A cache outage must not prevent saving the draw to PostgreSQL.
        log.warning("pick_cache_failed", error=type(exc).__name__)
    return snapshot


async def cached_pick(user_id: uuid.UUID, draw_id: uuid.UUID) -> dict | None:
    try:
        snapshot = await get_runtime().store.get_json(_key(user_id, draw_id))
    except RedisError as exc:
        log.warning("pick_cache_unavailable", error=type(exc).__name__)
        return None
    if snapshot and snapshot.get("id") == str(draw_id) and snapshot.get("user_id") == str(user_id):
        return snapshot
    return None


async def save_online(db, snapshot: dict) -> None:
    """Idempotent, including recovery if the picking worker stopped before commit."""
    user_id = uuid.UUID(snapshot["user_id"])
    session_id = uuid.UUID(snapshot["session_id"])
    draw_id = uuid.UUID(snapshot["id"])
    row = await db.get(Draw, draw_id)
    if row is None:
        session = await repo.ensure_draw_session(db, session_id, user_id)
        if session.id != session_id or session.user_id != user_id:
            raise PromptError("会话不存在", 404)
        row = await repo.save_picked_draw(
            db, draw_id=draw_id, user_id=user_id, session_id=session_id, method="online",
            spread_id=snapshot["spread_id"], question=snapshot["question"], cards=snapshot["cards"],
            significator=snapshot["significator"], intent=snapshot["intent"],
            created_at=datetime.fromisoformat(snapshot["created_at"]),
        )
    if (row.method != "online" or row.user_id != user_id or row.session_id != session_id or row.cards != snapshot["cards"]
            or row.spread_id != snapshot["spread_id"] or row.question != snapshot["question"]
            or row.significator != snapshot["significator"] or row.intent != snapshot["intent"]):
        raise PromptError("抽牌与已保存记录不一致，请从历史记录重新打开", 409)
