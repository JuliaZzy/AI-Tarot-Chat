import json
import uuid

import structlog

from app.core.config import get_settings
from app.core.runtime import get_runtime
from app.graphs.memory.state import ConsolidationResult
from app.llm.client import current_llm
from app.llm.prompting import CONSOLIDATE_PROMPT
from app.llm.structured import ainvoke_structured
from app.memory import repository as repo

log = structlog.get_logger()


def _ids(state: dict) -> tuple[uuid.UUID, uuid.UUID]:
    return uuid.UUID(state["user_id"]), uuid.UUID(state["session_id"])


async def claim(state: dict, config=None) -> dict:
    runtime = get_runtime()
    session_id = state["session_id"]
    locked = await runtime.store.set_nx(f"lock:consolidate:{session_id}", "1", 600)
    if not locked:
        return {"claimed": False}
    idle_before = repo.idle_cutoff(get_settings().session_idle_minutes)
    async with runtime.session_factory() as db:
        row = await repo.claim_session(
            db,
            uuid.UUID(session_id),
            force=bool(state.get("force")),
            idle_before=idle_before,
        )
    if row is None:
        await runtime.store.delete(f"lock:consolidate:{session_id}")
        return {"claimed": False}
    return {"claimed": True, "skip_memory": bool(row.skip_memory), "user_id": str(row.user_id)}


def route_after_claim(state: dict) -> str:
    if not state.get("claimed"):
        return "end"
    if state.get("skip_memory"):
        return "close"
    return "load"


async def load_transcript(state: dict, config=None) -> dict:
    user_id, session_id = _ids(state)
    async with get_runtime().session_factory() as db:
        messages = await repo.list_messages(db, session_id)
        facts = await repo.list_facts(db, user_id)
    if not messages:
        return {"empty": True, "transcript": "", "existing_facts": []}
    lines = [f"{item.role}: {item.content}" for item in messages]
    existing = [
        {
            "id": fact.id,
            "category": fact.category,
            "content": fact.content,
            "valid_until": fact.valid_until.isoformat() if fact.valid_until else None,
        }
        for fact in facts
    ]
    return {"empty": False, "transcript": "\n".join(lines), "existing_facts": existing}


def route_after_load(state: dict) -> str:
    if state.get("empty"):
        return "close"
    return "summarize"


async def summarize_and_extract(state: dict, config) -> dict:
    llm = current_llm(config, temperature=0.2, role="memory")
    facts = json.dumps(state.get("existing_facts") or [], ensure_ascii=False)
    prompt = (
        f"{CONSOLIDATE_PROMPT}\n\n现有事实：\n{facts}\n\n会话原文：\n{state.get('transcript') or ''}"
    )
    last_error = "unknown"
    for _ in range(2):
        try:
            result = await ainvoke_structured(llm, ConsolidationResult, prompt, config, background=True)
            summary = result.summary.strip()
            if len(summary) < 20:
                raise ValueError("short summary")
            return {
                "summary": summary[:800],
                "fact_ops": [op.model_dump() for op in result.fact_ops],
                "error": None,
            }
        except Exception as exc:
            last_error = type(exc).__name__
    log.warning("consolidate_failed", error=last_error, session_id=state.get("session_id"))
    return {"error": "consolidate_failed"}


def route_after_summary(state: dict) -> str:
    if state.get("error"):
        return "rollback"
    return "apply"


async def apply_fact_ops(state: dict, config=None) -> dict:
    user_id, session_id = _ids(state)
    async with get_runtime().session_factory() as db:
        await repo.apply_fact_ops(db, user_id, session_id, state.get("fact_ops") or [])
    return {}


async def save_episode(state: dict, config=None) -> dict:
    user_id, session_id = _ids(state)
    summary = (state.get("summary") or "").strip()
    if summary:
        async with get_runtime().session_factory() as db:
            await repo.save_episode(db, user_id, session_id, summary)
    return {}


async def _finish(state: dict, status: str) -> dict:
    runtime = get_runtime()
    session_id = uuid.UUID(state["session_id"])
    async with runtime.session_factory() as db:
        await repo.set_session_status(db, session_id, status, only_from="closing")
    await runtime.store.delete(f"lock:consolidate:{state['session_id']}")
    return {"closed": status == "closed"}


async def close_session(state: dict, config=None) -> dict:
    return await _finish(state, "closed")


async def rollback(state: dict, config=None) -> dict:
    return await _finish(state, "active")
