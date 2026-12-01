import time
import uuid

import structlog

from app.core.config import get_settings
from app.core.runtime import get_runtime
from app.domain.errors import PromptError
from app.graphs.stream import emit
from app.llm.client import current_llm, llm_slot
from app.llm.prompting import build_messages, compact_turn, resolve_cards
from app.llm.text import address_reader, message_text, usage_pair
from app.llm.tracing import model_run_config
from app.memory import repository as repo

log = structlog.get_logger()


async def _quiet(label: str, awaitable, default):
    try:
        return await awaitable
    except PromptError:
        raise
    except Exception:
        log.warning("context_degraded", part=label)
        return default


async def load_context(state: dict, config) -> dict:
    runtime = get_runtime()
    user_id = uuid.UUID(state["user_id"])
    session_id = uuid.UUID(state["session_id"])
    async with runtime.session_factory() as db:
        draw_payload = None
        if state.get("draw_id"):
            try:
                draw_id = uuid.UUID(state["draw_id"])
            except ValueError as exc:
                raise PromptError("抽牌不存在") from exc
            draw = await repo.get_draw(db, draw_id, user_id)
            if draw is None or draw.session_id != session_id:
                raise PromptError("抽牌不存在")
            draw_payload = {
                "id": str(draw.id),
                "spread_id": draw.spread_id,
                "question": draw.question,
                "cards": draw.cards,
                "intent": draw.intent,
            }
        facts = await _quiet("facts", repo.get_active_facts(db, user_id), [])
        long_term = await _quiet("long_term", repo.get_long_term(db, user_id), [])
        history = await _quiet("history", repo.get_recent_messages(db, session_id), [])
        session = await db.get(repo.ChatSession, session_id)
        stored_summary = session.summary if session is not None else None
    summaries = await _quiet(
        "session_summaries",
        get_runtime().store.get_json(f"sess_sum:{state['session_id']}"),
        None,
    )
    if not summaries and stored_summary:
        summaries = [stored_summary]
    question = (state.get("question") or "").strip()
    if not question and draw_payload:
        question = draw_payload["question"]
    return {
        "question": question,
        "draw": draw_payload,
        "facts": facts,
        "long_term": long_term,
        "session_summaries": summaries or [],
        "history": history,
    }


async def build_prompt(state: dict, config=None) -> dict:
    question = (state.get("question") or "").strip()
    if not question:
        raise PromptError("请输入问题")
    draw = state.get("draw")
    resolved = resolve_cards(draw["spread_id"], draw["cards"]) if draw else []
    messages = build_messages(
        question=question,
        draw=draw,
        facts=state.get("facts") or [],
        long_term=state.get("long_term") or [],
        session_summaries=state.get("session_summaries") or [],
        history=state.get("history") or [],
    )
    return {"messages": messages, "resolved": resolved, "question": question}


async def generate(state: dict, config) -> dict:
    llm = current_llm(config)
    parts: list[str] = []
    usage = None
    started = time.perf_counter()
    log.info("llm_start", session_id=state.get("session_id"))
    async with llm_slot():
        async for chunk in llm.astream(state["messages"], model_run_config(config)):
            text = message_text(chunk.content)
            if text:
                parts.append(text)
                emit({"type": "token", "t": text})
            if getattr(chunk, "usage_metadata", None):
                usage = chunk.usage_metadata
    tokens_in, tokens_out = usage_pair(usage)
    return {
        "answer": address_reader("".join(parts)),
        "latency_ms": int((time.perf_counter() - started) * 1000),
        "tokens_in": tokens_in,
        "tokens_out": tokens_out,
    }


async def persist(state: dict, config=None) -> dict:
    runtime = get_runtime()
    settings = get_settings()
    draw = state.get("draw")
    resolved = state.get("resolved") or []
    if draw and not resolved:
        resolved = resolve_cards(draw["spread_id"], draw["cards"])
    user_text = compact_turn(state.get("question") or "", resolved)
    answer = state.get("answer") or ""
    draw_id = uuid.UUID(draw["id"]) if draw else None

    async def _write():
        async with runtime.session_factory() as db:
            reading = await repo.add_turn(
                db,
                session_id=uuid.UUID(state["session_id"]),
                draw_id=draw_id,
                question=user_text,
                answer=answer,
                model=settings.llm_model,
                prompt_version=settings.prompt_version,
                latency_ms=state.get("latency_ms"),
                tokens_in=state.get("tokens_in"),
                tokens_out=state.get("tokens_out"),
                skip_memory=state.get("risk") == "crisis",
            )
            return str(reading.id)

    try:
        reading_id = await _write()
    except Exception:
        log.warning("persist_retry", session_id=state.get("session_id"))
        reading_id = await _write()
    return {"reading_id": reading_id, "risk": state.get("risk", "ok"), "answer": answer}
