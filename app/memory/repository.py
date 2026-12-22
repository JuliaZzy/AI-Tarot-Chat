import asyncio
import uuid
from datetime import date, datetime, timedelta, timezone
from time import monotonic

import structlog
from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import ChatSession, Draw, EpisodicMemory, Message, Reading, User, UserFact, utcnow
from app.domain.errors import PromptError

log = structlog.get_logger()
CATEGORIES = {"basic", "topic", "event", "preference"}


def aware(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _parse_date(value) -> date | None:
    if value in (None, ""):
        return None
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    try:
        return date.fromisoformat(str(value)[:10])
    except ValueError:
        return None


async def get_user_by_openid(db: AsyncSession, openid: str) -> User | None:
    return (await db.execute(select(User).where(User.openid == openid))).scalar_one_or_none()


async def upsert_wechat_user(db: AsyncSession, openid: str, unionid: str | None) -> User:
    user = await get_user_by_openid(db, openid)
    if user is not None:
        if unionid and user.unionid != unionid:
            user.unionid = unionid
            await db.commit()
        return user
    unbound = list((await db.execute(select(User).where(User.openid.is_(None)))).scalars().all())
    if len(unbound) == 1:
        user = unbound[0]
        user.openid = openid
        user.unionid = unionid
    else:
        user = User(openid=openid, unionid=unionid)
        db.add(user)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        user = await get_user_by_openid(db, openid)
        if user is None:
            raise
        return user
    await db.refresh(user)
    return user


async def get_session(db: AsyncSession, session_id: uuid.UUID, user_id: uuid.UUID) -> ChatSession | None:
    row = await db.get(ChatSession, session_id)
    if row is None or row.user_id != user_id:
        return None
    return row


async def create_session(db: AsyncSession, user_id: uuid.UUID) -> ChatSession:
    row = ChatSession(user_id=user_id)
    db.add(row)
    await db.commit()
    await db.refresh(row)
    return row


async def ensure_draw_session(db: AsyncSession, session_id: uuid.UUID, user_id: uuid.UUID) -> ChatSession:
    row = await db.get(ChatSession, session_id)
    if row is not None and row.user_id == user_id:
        row.last_active_at = utcnow()
        await db.commit()
        return row
    if row is None:
        row = ChatSession(id=session_id, user_id=user_id)
        db.add(row)
        try:
            await db.commit()
            return row
        except IntegrityError:
            await db.rollback()
            existing = await db.get(ChatSession, session_id)
            if existing is not None and existing.user_id == user_id:
                return existing
            if existing is None:
                raise
    raise PromptError("会话不存在", 404)


async def get_or_create_active_session(db: AsyncSession, user_id: uuid.UUID) -> ChatSession:
    stmt = (
        select(ChatSession)
        .where(ChatSession.user_id == user_id, ChatSession.status == "active")
        .order_by(ChatSession.last_active_at.desc())
    )
    row = (await db.execute(stmt)).scalars().first()
    if row is not None:
        row.last_active_at = utcnow()
        await db.commit()
        await db.refresh(row)
        return row
    return await create_session(db, user_id)


async def idle_sessions(db: AsyncSession, user_id: uuid.UUID, idle_before: datetime) -> list[uuid.UUID]:
    rows = (
        await db.execute(select(ChatSession).where(ChatSession.user_id == user_id, ChatSession.status == "active"))
    ).scalars().all()
    found = []
    for row in rows:
        if aware(row.last_active_at) < idle_before:
            found.append(row.id)
    return found


async def claim_session(db: AsyncSession, session_id: uuid.UUID, *, force: bool, idle_before: datetime) -> ChatSession | None:
    row = await db.get(ChatSession, session_id)
    if row is None or row.status != "active":
        return None
    if not force and aware(row.last_active_at) >= idle_before:
        return None
    result = await db.execute(
        update(ChatSession)
        .where(ChatSession.id == session_id, ChatSession.status == "active")
        .values(status="closing")
        .returning(ChatSession.id)
    )
    claimed = result.first()
    await db.commit()
    if claimed is None:
        return None
    await db.refresh(row)
    return row


async def set_session_status(db: AsyncSession, session_id: uuid.UUID, status: str, *, only_from: str | None = None) -> None:
    stmt = update(ChatSession).where(ChatSession.id == session_id)
    if only_from is not None:
        stmt = stmt.where(ChatSession.status == only_from)
    await db.execute(stmt.values(status=status))
    await db.commit()


async def release_stuck_sessions(db: AsyncSession) -> None:
    await db.execute(update(ChatSession).where(ChatSession.status == "closing").values(status="active"))
    await db.commit()


async def save_picked_draw(
    db: AsyncSession,
    *,
    draw_id: uuid.UUID,
    user_id: uuid.UUID,
    session_id: uuid.UUID,
    spread_id: str,
    question: str,
    method: str,
    cards: list[dict],
    intent: dict | None,
    significator: dict | None = None,
    created_at: datetime | None = None,
) -> Draw:
    # Manual draws have fresh UUIDs. Online writes already checked the id,
    # and the primary key resolves races between the two writers below.
    row = Draw(
        id=draw_id,
        user_id=user_id,
        session_id=session_id,
        spread_id=spread_id,
        question=question,
        method=method,
        created_at=created_at or utcnow(),
        intent=intent,
        cards=cards,
        significator=significator,
    )
    db.add(row)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        existing = await db.get(Draw, draw_id)
        if existing is not None:
            return existing
        raise
    return row


async def get_draw(db: AsyncSession, draw_id: uuid.UUID, user_id: uuid.UUID) -> Draw | None:
    row = await db.get(Draw, draw_id)
    if row is None or row.user_id != user_id:
        return None
    return row


async def wait_for_draw(
    db: AsyncSession,
    draw_id: uuid.UUID,
    user_id: uuid.UUID,
    timeout: float = 8.0,
) -> Draw | None:
    deadline = monotonic() + timeout
    while True:
        row = await db.get(Draw, draw_id, populate_existing=True)
        if row is not None:
            return row if row.user_id == user_id else None
        if monotonic() >= deadline:
            return None
        await asyncio.sleep(0.03)


async def latest_draw_for_session(db: AsyncSession, session_id: uuid.UUID, user_id: uuid.UUID) -> Draw | None:
    stmt = (
        select(Draw)
        .where(Draw.session_id == session_id, Draw.user_id == user_id)
        .order_by(Draw.created_at.desc())
        .limit(1)
    )
    return (await db.execute(stmt)).scalars().first()


async def list_draws(db: AsyncSession, user_id: uuid.UUID, limit: int) -> list[Draw]:
    stmt = select(Draw).where(Draw.user_id == user_id).order_by(Draw.created_at.desc()).limit(limit)
    return list((await db.execute(stmt)).scalars().all())


async def memory_revision(db: AsyncSession, user_id: uuid.UUID) -> str:
    """Small stamp for the seeker page. A new or edited fact, or a new episode, changes it."""
    fact_count, latest_fact = (
        await db.execute(
            select(func.count(), func.max(UserFact.updated_at)).where(
                UserFact.user_id == user_id, UserFact.status == "active"
            )
        )
    ).one()
    episode_count, latest_episode = (
        await db.execute(
            select(func.count(), func.max(EpisodicMemory.created_at)).where(EpisodicMemory.user_id == user_id)
        )
    ).one()

    def iso(value: datetime | None) -> str:
        return "" if value is None else value.isoformat()

    return f"{fact_count}:{iso(latest_fact)}:{episode_count}:{iso(latest_episode)}"


async def history_revision(db: AsyncSession, user_id: uuid.UUID) -> str:
    """Small stamp for the draw list. A new draw, reading, or follow-up changes it."""
    draw_count, latest_draw = (
        await db.execute(select(func.count(), func.max(Draw.created_at)).where(Draw.user_id == user_id))
    ).one()
    latest_reading = await db.scalar(
        select(func.max(Reading.created_at)).join(Draw, Reading.draw_id == Draw.id).where(Draw.user_id == user_id)
    )
    latest_message = await db.scalar(
        select(func.max(Message.id)).join(Draw, Message.draw_id == Draw.id).where(Draw.user_id == user_id)
    )

    def stamp(value: datetime | None) -> str:
        return "" if value is None else value.isoformat()

    return f"{draw_count}:{stamp(latest_draw)}:{stamp(latest_reading)}:{latest_message or 0}"


async def latest_reading_for_draw(db: AsyncSession, draw_id: uuid.UUID) -> Reading | None:
    stmt = select(Reading).where(Reading.draw_id == draw_id).order_by(Reading.created_at.desc()).limit(1)
    return (await db.execute(stmt)).scalars().first()


async def get_active_facts(db: AsyncSession, user_id: uuid.UUID) -> list[dict]:
    today = date.today()
    stmt = select(UserFact).where(
        UserFact.user_id == user_id,
        UserFact.status == "active",
        or_(UserFact.valid_until.is_(None), UserFact.valid_until >= today),
    )
    rows = (await db.execute(stmt)).scalars().all()
    return [{"id": row.id, "category": row.category, "content": row.content} for row in rows]


async def list_facts(db: AsyncSession, user_id: uuid.UUID) -> list[UserFact]:
    stmt = select(UserFact).where(UserFact.user_id == user_id, UserFact.status == "active").order_by(UserFact.id)
    return list((await db.execute(stmt)).scalars().all())


async def list_all_facts(db: AsyncSession, user_id: uuid.UUID) -> list[UserFact]:
    stmt = select(UserFact).where(UserFact.user_id == user_id)
    return list((await db.execute(stmt)).scalars().all())


async def get_long_term(db: AsyncSession, user_id: uuid.UUID, limit: int = 3) -> list[str]:
    stmt = (
        select(EpisodicMemory)
        .where(EpisodicMemory.user_id == user_id)
        .order_by(EpisodicMemory.created_at.desc())
        .limit(limit)
    )
    rows = list((await db.execute(stmt)).scalars().all())
    return [row.summary for row in reversed(rows)]


async def list_episodes(db: AsyncSession, user_id: uuid.UUID) -> list[EpisodicMemory]:
    stmt = select(EpisodicMemory).where(EpisodicMemory.user_id == user_id).order_by(EpisodicMemory.created_at.desc())
    return list((await db.execute(stmt)).scalars().all())


async def get_recent_messages(db: AsyncSession, session_id: uuid.UUID, max_turns: int = 4) -> list[dict]:
    stmt = select(Message).where(Message.session_id == session_id).order_by(Message.id.desc()).limit(max_turns * 2)
    rows = list(reversed((await db.execute(stmt)).scalars().all()))
    return [{"role": row.role, "content": row.content} for row in rows]


async def list_messages(db: AsyncSession, session_id: uuid.UUID) -> list[Message]:
    stmt = select(Message).where(Message.session_id == session_id).order_by(Message.id)
    return list((await db.execute(stmt)).scalars().all())


async def followups_for_draw(db: AsyncSession, draw: Draw) -> list[dict]:
    """这次抽牌之后的全部追问，按发生顺序。第一轮是牌面解读，不放进追问里。"""
    rows = await list_messages(db, draw.session_id)
    active = None
    chosen: list[Message] = []
    for row in rows:
        if row.draw_id is not None:
            active = row.draw_id
        if active == draw.id:
            chosen.append(row)
    pairs = []
    pending = None
    for row in chosen:
        if row.role == "user":
            pending = row.content
        elif row.role == "assistant" and pending is not None:
            pairs.append({"id": str(row.id), "question": pending, "content": row.content})
            pending = None
    return pairs[1:]


async def add_turn(
    db: AsyncSession,
    *,
    session_id: uuid.UUID,
    draw_id: uuid.UUID | None,
    question: str,
    answer: str,
    model: str,
    prompt_version: str,
    latency_ms: int | None,
    tokens_in: int | None,
    tokens_out: int | None,
    skip_memory: bool,
    reading_draw_id: uuid.UUID | None = None,
) -> Reading:
    db.add(Message(session_id=session_id, role="user", content=question, draw_id=draw_id))
    db.add(Message(session_id=session_id, role="assistant", content=answer, draw_id=draw_id))
    reading = Reading(
        session_id=session_id,
        draw_id=reading_draw_id,
        model=model,
        prompt_version=prompt_version,
        content=answer,
        latency_ms=latency_ms,
        tokens_in=tokens_in,
        tokens_out=tokens_out,
    )
    db.add(reading)
    session = await db.get(ChatSession, session_id)
    if session is not None:
        session.last_active_at = utcnow()
        if skip_memory:
            session.skip_memory = True
    await db.commit()
    # IDs are assigned at flush and expire_on_commit=False. A failed refresh
    # after a successful commit would cause the entire turn to be retried.
    return reading


async def get_reading(db: AsyncSession, reading_id: uuid.UUID, user_id: uuid.UUID) -> tuple[Reading, ChatSession] | None:
    reading = await db.get(Reading, reading_id)
    if reading is None:
        return None
    session = await db.get(ChatSession, reading.session_id)
    if session is None or session.user_id != user_id:
        return None
    return reading, session


async def apply_fact_ops(db: AsyncSession, user_id: uuid.UUID, session_id: uuid.UUID, ops: list[dict]) -> int:
    existing = await list_all_facts(db, user_id)
    by_id = {row.id: row for row in existing}
    active_keys = {(row.category, row.content.strip()) for row in existing if row.status == "active"}
    applied = 0
    for op in ops:
        kind = op.get("op")
        if kind in {"update", "delete", "noop"}:
            row = by_id.get(op.get("id"))
            if row is None:
                log.warning("fact_op_dropped", op=kind, fact_id=op.get("id"))
                continue
            if kind == "noop":
                applied += 1
                continue
            if kind == "delete":
                row.status = "archived"
                row.updated_at = utcnow()
                applied += 1
                continue
            content = str(op.get("content") or "").strip()
            if not content:
                log.warning("fact_op_dropped", op="update", fact_id=row.id)
                continue
            row.content = content
            if op.get("category") in CATEGORIES:
                row.category = op["category"]
            if op.get("valid_until"):
                row.valid_until = _parse_date(op.get("valid_until"))
            row.updated_at = utcnow()
            applied += 1
            continue
        if kind != "add":
            continue
        category = op.get("category")
        content = str(op.get("content") or "").strip()
        if category not in CATEGORIES or not content:
            log.warning("fact_op_dropped", op="add")
            continue
        if (category, content) in active_keys:
            continue
        db.add(
            UserFact(
                user_id=user_id,
                category=category,
                content=content,
                valid_until=_parse_date(op.get("valid_until")),
                source_session_id=session_id,
            )
        )
        active_keys.add((category, content))
        applied += 1
    await db.commit()
    return applied


async def episode_exists(db: AsyncSession, session_id: uuid.UUID) -> bool:
    stmt = select(EpisodicMemory.id).where(EpisodicMemory.session_id == session_id)
    return (await db.execute(stmt)).first() is not None


async def save_episode(db: AsyncSession, user_id: uuid.UUID, session_id: uuid.UUID, summary: str) -> None:
    if await episode_exists(db, session_id):
        return
    db.add(EpisodicMemory(user_id=user_id, session_id=session_id, summary=summary))
    await db.commit()


async def archive_fact(db: AsyncSession, user_id: uuid.UUID, fact_id: int) -> bool:
    row = await db.get(UserFact, fact_id)
    if row is None or row.user_id != user_id:
        return False
    row.status = "archived"
    row.updated_at = utcnow()
    await db.commit()
    return True


async def clear_memory(db: AsyncSession, user_id: uuid.UUID) -> list[uuid.UUID]:
    await db.execute(
        update(UserFact).where(UserFact.user_id == user_id, UserFact.status == "active").values(status="archived", updated_at=utcnow())
    )
    await db.execute(delete(EpisodicMemory).where(EpisodicMemory.user_id == user_id))
    sessions = (await db.execute(select(ChatSession).where(ChatSession.user_id == user_id))).scalars().all()
    ids = []
    for session in sessions:
        session.summary = None
        ids.append(session.id)
    await db.commit()
    return ids


def idle_cutoff(minutes: int) -> datetime:
    return datetime.now(timezone.utc) - timedelta(minutes=minutes)
