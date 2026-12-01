import json

import structlog
from langgraph.types import interrupt

from app.domain.spreads import SPREADS
from app.graphs.recommend.state import MAX_CLARIFY, Intent, SpreadChoice
from app.llm.client import current_llm
from app.llm.prompting import CHOOSE_PROMPT, INTENT_PROMPT
from app.llm.structured import ainvoke_structured
from app.recommend.index import catalog_text

log = structlog.get_logger()


async def understand_intent(state: dict, config) -> dict:
    llm = current_llm(config, temperature=0.2)
    extra = "\n".join(state.get("clarifications") or [])
    text = state.get("question") or ""
    if extra:
        text = f"{text}\n补充：{extra}"
    prompt = f"{INTENT_PROMPT}\n\n用户文本：\n{text}"
    try:
        intent = await ainvoke_structured(llm, Intent, prompt, config)
        return {"intent": intent.model_dump()}
    except Exception:
        log.warning("intent_failed")
        return {"intent": {}}


def route_after_intent(state: dict) -> str:
    intent = state.get("intent") or {}
    if (
        intent.get("needs_clarification")
        and intent.get("clarification_question")
        and state.get("clarify_count", 0) < MAX_CLARIFY
    ):
        return "ask_user"
    return "choose"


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
    for item in items:
        spread_id = item["spread_id"] if isinstance(item, dict) else item.spread_id
        reason = item.get("reason") if isinstance(item, dict) else item.reason
        spread = SPREADS.get(spread_id)
        if spread is None or any(row["spread_id"] == spread.id for row in chosen):
            continue
        chosen.append(
            {
                "spread_id": spread.id,
                "reason": (reason or "").strip() or spread.description,
                "score": 1.0,
            }
        )
        if len(chosen) == 3:
            break
    return chosen


async def choose_spreads(state: dict, config) -> dict:
    llm = current_llm(config, temperature=0.2)
    prompt = (
        f"{CHOOSE_PROMPT}\n\n牌阵目录：\n{catalog_text()}\n\n"
        f"问题：{state.get('question') or ''}\n"
        f"用户补充：{json.dumps(state.get('clarifications') or [], ensure_ascii=False)}\n"
        f"已识别的意图：{json.dumps(state.get('intent') or {}, ensure_ascii=False)}"
    )
    try:
        result = await ainvoke_structured(llm, SpreadChoice, prompt, config)
        items = result.items
    except Exception:
        log.warning("choose_failed")
        items = []
    return {"recommendations": accepted_choices(items)}


def finalize(state: dict) -> dict:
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
    return {"recommendations": cleaned[:3], "intent": state.get("intent") or {}}
