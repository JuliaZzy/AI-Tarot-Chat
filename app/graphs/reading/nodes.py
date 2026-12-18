import time
import uuid

import structlog
from langchain_core.messages import AIMessage, HumanMessage

from app.core.config import get_settings
from app.core.runtime import get_runtime
from app.domain.errors import PromptError
from app.domain.spreads import SPREADS, ask_date
from app.graphs.stream import emit
from app.llm.client import current_llm, llm_slot
from app.llm.guard import check_follow, check_output, strip_care_marker, unsupported_terms
from app.llm.prompting import build_messages, compact_turn, reading_layout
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


def _draw_payload(draw) -> dict:
    anchor = ask_date(draw.created_at).isoformat() if draw.created_at is not None else None
    return {
        "id": str(draw.id),
        "spread_id": draw.spread_id,
        "question": draw.question,
        "cards": draw.cards,
        "intent": draw.intent,
        "significator": draw.significator,
        "anchor": anchor,
    }


async def load_context(state: dict, config) -> dict:
    runtime = get_runtime()
    user_id = uuid.UUID(state["user_id"])
    session_id = uuid.UUID(state["session_id"])
    async with runtime.session_factory() as db:
        session = await repo.get_session(db, session_id, user_id)
        if session is None:
            raise PromptError("会话不存在", 404)
        draw_payload = None
        prior_payload = None
        follow = bool(state.get("follow"))
        if state.get("draw_id"):
            try:
                draw_id = uuid.UUID(state["draw_id"])
            except ValueError as exc:
                raise PromptError("抽牌不存在") from exc
            draw = await repo.wait_for_draw(db, draw_id, user_id)
            if draw is None or draw.session_id != session_id:
                raise PromptError("抽牌不存在")
            if follow:
                prior_payload = _draw_payload(draw)
            else:
                draw_payload = _draw_payload(draw)
        if draw_payload is None and prior_payload is None:
            latest = await _quiet("prior_draw", repo.latest_draw_for_session(db, session_id, user_id), None)
            if latest is not None:
                prior_payload = _draw_payload(latest)
        facts = await _quiet("facts", repo.get_active_facts(db, user_id), [])
        long_term = await _quiet("long_term", repo.get_long_term(db, user_id), [])
        history = await _quiet("history", repo.get_recent_messages(db, session_id), [])
        stored_summary = session.summary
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
        "prior_draw": prior_payload,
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
    prior = None if draw else state.get("prior_draw")
    source = draw or prior
    resolved = reading_layout(source)[1] if source else []
    messages = build_messages(
        question=question,
        draw=draw,
        prior_draw=prior,
        facts=state.get("facts") or [],
        long_term=state.get("long_term") or [],
        session_summaries=state.get("session_summaries") or [],
        history=state.get("history") or [],
    )
    return {"messages": messages, "resolved": resolved, "question": question, "follow": draw is None}


async def _collect(llm, messages, config, on_token=None):
    parts: list[str] = []
    usage = None
    async for chunk in llm.astream(messages, model_run_config(config)):
        text = message_text(chunk.content)
        if text:
            parts.append(text)
            if on_token:
                on_token(text)
        if getattr(chunk, "usage_metadata", None):
            usage = chunk.usage_metadata
    return "".join(parts), usage


def _merge_usage(left, right):
    if left is None:
        return right
    if right is None:
        return left

    def _value(obj, key: str) -> int:
        raw = obj.get(key) if isinstance(obj, dict) else getattr(obj, key, None)
        return raw or 0

    return {
        "input_tokens": _value(left, "input_tokens") + _value(right, "input_tokens"),
        "output_tokens": _value(left, "output_tokens") + _value(right, "output_tokens"),
    }


def _imagery_keys(state: dict, resolved: list[dict]) -> list[str] | None:
    """全版多张才要求原画短语。单张和简版的格式没有这条。"""
    if state.get("follow") or not state.get("draw") or len(resolved) <= 1:
        return None
    if SPREADS[state["draw"]["spread_id"]].reading.card_style == "compact":
        return None
    return [card.get("imagery_key") or "" for card in resolved]


def _user_text(state: dict) -> str:
    parts = [state.get("question") or ""]
    for item in state.get("history") or []:
        if item.get("role") == "user":
            parts.append(item.get("content") or "")
    return "\n".join(parts)


def _revision(errors: list[str], *, follow: bool, risky: list[str] | None = None) -> str:
    lines = "\n".join(f"- {item}" for item in errors)
    if risky:
        words = "、".join(risky)
        lines = f"{lines}\n- 删掉这些词所在的断言，这些词对方没有说过：{words}".strip()
    ending = "只输出修改后的完整回答。" if follow else "只输出修改后的完整解读。"
    return f"上次回答需要修改，请整篇重写，不要解释这些意见。\n{lines}\n{ending}"


async def generate(state: dict, config) -> dict:
    llm = current_llm(config, role="reading")
    messages = list(state["messages"])
    started = time.perf_counter()
    resolved = state.get("resolved") or []
    follow = bool(state.get("follow"))
    drawn = [card["display_name"] for card in resolved]
    log.info("llm_start", session_id=state.get("session_id"))
    streamed: list[str] = []

    def push(text: str) -> None:
        streamed.append(text)
        emit({"type": "token", "t": text})

    async with llm_slot():
        raw, usage = await _collect(llm, messages, config, push if follow else None)
        answer = address_reader(raw)
        user_text = _user_text(state)
        if follow:
            errors = check_follow(answer, drawn)
        elif resolved:
            errors = check_output(answer, len(resolved), drawn, imagery_keys=_imagery_keys(state, resolved))
        else:
            errors = []
        risky = [] if answer.lstrip().startswith("[关怀]") else unsupported_terms(answer, user_text)
        if errors or risky:
            log.warning("reading_retry", session_id=state.get("session_id"), errors=errors, risky=risky)
            retry = messages + [
                AIMessage(content=raw),
                HumanMessage(content=_revision(errors, follow=follow, risky=risky)),
            ]
            if follow:
                streamed.clear()
                emit({"type": "reset"})
            raw, second = await _collect(llm, retry, config, push if follow else None)
            usage = _merge_usage(usage, second)
            answer = address_reader(raw)
            still = unsupported_terms(answer, user_text)
            if still:
                log.warning("unsupported_terms", session_id=state.get("session_id"), terms=still)
        answer = strip_care_marker(answer)
    if follow:
        if "".join(streamed) != answer:
            emit({"type": "replace", "t": answer})
    elif answer:
        emit({"type": "token", "t": answer})
    tokens_in, tokens_out = usage_pair(usage)
    return {
        "answer": answer,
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
        resolved = reading_layout(draw)[1]
    user_text = compact_turn(state.get("question") or "", resolved) if draw else (state.get("question") or "")
    answer = state.get("answer") or ""
    linked = draw or (state.get("prior_draw") if state.get("follow") else None)
    message_draw_id = uuid.UUID(linked["id"]) if linked else None
    reading_draw_id = uuid.UUID(draw["id"]) if draw else None

    async def _write():
        async with runtime.session_factory() as db:
            reading = await repo.add_turn(
                db,
                session_id=uuid.UUID(state["session_id"]),
                draw_id=message_draw_id,
                reading_draw_id=reading_draw_id,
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
