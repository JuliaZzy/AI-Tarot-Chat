import re
from time import monotonic

import structlog
from langgraph.types import interrupt
from pydantic import ValidationError

from app.domain.spreads import SPREADS
from app.graphs.recommend.prompts import focus_source, recommendation_request, summary_prompt
from app.graphs.recommend.state import FOCUS_LIMIT, MAX_CLARIFY, FocusSummary, Intent, RerankItem
from app.llm.client import current_llm
from app.llm.structured import ainvoke_fields_once, ainvoke_structured

log = structlog.get_logger()


def focus_line(state: dict) -> str:
    source = focus_source(state)
    value = (state.get("intent") or {}).get("short_question")
    if source and len(source) <= FOCUS_LIMIT:
        if value == source:
            return value
        log.warning("intent_focus_mismatch", missing=not value)
        return source
    short = value.strip().strip("“”\"'「」").strip() if isinstance(value, str) else ""
    truncated = source.startswith(short) or short.endswith(("…", "...", "，", "、"))
    if short and len(short) <= FOCUS_LIMIT and not truncated:
        return short

    # 模型漏填或格式错误时，只取原文中完整的问句，不按字数截断。
    log.warning("intent_focus_invalid", length=len(short))
    for sentence in reversed(re.split(r"(?<=[。！？!?；])", source)):
        sentence = sentence.strip()
        if 1 < len(sentence) <= FOCUS_LIMIT and sentence.endswith(("？", "?")):
            return sentence
    return "关于这件事，我最想弄清楚的是什么？"


async def summarize_focus(question: str, config) -> str:
    started = monotonic()
    state = {"question": question}
    prompt = summary_prompt(question)
    llm = current_llm(config, temperature=0.2, role="fast")
    try:
        fields = await ainvoke_fields_once(llm, FocusSummary.model_json_schema(), prompt, config)
    except Exception as exc:
        log.warning("focus_failed", error=type(exc).__name__)
        fields = {}
    focus = focus_line({**state, "intent": fields})
    log.info("focus_finished", prompt_chars=len(prompt), elapsed_ms=round((monotonic() - started) * 1000))
    return focus


def _validated_intent(state: dict, raw, *, allow_clarification: bool) -> Intent:
    fields = raw.copy() if isinstance(raw, dict) else {}
    fields["short_question"] = focus_line({**state, "intent": fields})
    try:
        intent = Intent.model_validate(fields)
    except ValidationError as exc:
        # 单个错误字段使用默认值，保留其余意图和推荐结果。
        for error in exc.errors():
            fields.pop(error["loc"][0], None)
        log.warning("intent_fields_invalid", count=exc.error_count())
        intent = Intent.model_validate(fields)
    if not allow_clarification or not (intent.needs_clarification and (intent.clarification_question or "").strip()):
        intent.needs_clarification = False
        intent.clarification_question = None
    return intent


def route_after_intent(state: dict) -> str:
    return "ask_user" if state["intent"]["needs_clarification"] else "finalize"


def ask_user(state: dict) -> dict:
    answer = interrupt({"question": state["intent"]["clarification_question"]})
    text = "" if answer is None else str(answer).strip()
    clarifications = list(state.get("clarifications") or [])
    if text:
        clarifications.append(text)
    return {
        "clarifications": clarifications,
        "clarify_count": state.get("clarify_count", 0) + 1,
    }


def accepted_choices(items) -> list[dict]:
    chosen = []
    if not isinstance(items, list):
        return chosen
    for item in items:
        try:
            choice = RerankItem.model_validate(item)
        except ValidationError:
            continue
        spread = SPREADS.get(choice.spread_id)
        if spread is None or any(row["spread_id"] == spread.id for row in chosen):
            continue
        chosen.append(
            {
                "spread_id": spread.id,
                "reason": choice.reason.strip() or spread.description,
                "score": 1.0,
            }
        )
        if len(chosen) == 3:
            break
    return chosen


async def choose_spreads(state: dict, config) -> dict:
    started = monotonic()
    llm = current_llm(config, temperature=0.2, role="fast")
    allow_clarification = state.get("clarify_count", 0) < MAX_CLARIFY and not state.get("clarifications")
    prompt, schema = recommendation_request(state, allow_clarification=allow_clarification)
    try:
        result = await ainvoke_structured(llm, schema, prompt, config)
    except Exception as exc:
        log.warning("choose_failed", error=type(exc).__name__)
        result = {}
    intent = _validated_intent(state, result.get("intent"), allow_clarification=allow_clarification)
    chosen = [] if intent.needs_clarification else accepted_choices(result.get("items"))
    log.info("choose_finished", prompt_chars=len(prompt), count=len(chosen),
             needs_clarification=intent.needs_clarification,
             elapsed_ms=round((monotonic() - started) * 1000))
    return {"intent": intent.model_dump(), "recommendations": chosen}


def finalize(state: dict) -> dict:
    started = monotonic()
    cleaned = []
    for item in state.get("recommendations") or []:
        spread = SPREADS.get(item.get("spread_id"))
        if spread is None or any(row["spread_id"] == spread.id for row in cleaned):
            continue
        cleaned.append(
            {
                "spread_id": spread.id,
                "name_zh": spread.name_zh,
                "reason": item.get("reason") or spread.description,
                "score": item.get("score", 0),
            }
        )
    result = {
        "recommendations": cleaned[:3],
        "intent": state.get("intent") or {},
        "focus": focus_line(state),
    }
    log.info("recommend_finalized", elapsed_ms=round((monotonic() - started) * 1000))
    return result
