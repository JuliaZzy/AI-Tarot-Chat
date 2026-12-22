from time import monotonic

import structlog
from langchain_core.messages import HumanMessage

from app.core.config import get_settings
from app.graphs.stream import emit
from app.llm.client import current_llm, llm_slot
from app.llm.prompting import CRISIS_TEMPLATE
from app.llm.text import message_text
from app.llm.tracing import model_run_config

log = structlog.get_logger()

_HARD = (
    "自杀",
    "自尽",
    "自残",
    "轻生",
    "结束生命",
    "不想活",
    "活不下去",
    "割腕",
    "跳楼",
    "kill myself",
    "suicide",
    "self-harm",
    "end my life",
)
_SOFT = ("没有活着的意义", "活着没意思", "伤害自己", "不想醒过来", "结束一切")


def assess_risk(text: str) -> str:
    folded = text.lower()
    if "想死" in folded and "想死机" not in folded:
        return "crisis"
    if any(word in folded for word in _HARD):
        return "crisis"
    if any(word in folded for word in _SOFT):
        return "uncertain"
    return "ok"


async def _classify(text: str, config) -> str:
    llm = current_llm(config, temperature=0, role="guard")
    try:
        async with llm_slot():
            response = await llm.ainvoke(
                [
                    HumanMessage(
                        content=(
                            "判断用户是否在表达自伤或轻生。只回答 crisis 或 ok。\n"
                            f"文本：{text}"
                        )
                    )
                ],
                model_run_config(config),
            )
    except Exception:
        log.warning("crisis_classifier_failed")
        return "crisis"
    if "crisis" in message_text(response.content).lower():
        return "crisis"
    return "ok"


async def safety_check(state: dict, config) -> dict:
    started = monotonic()
    level = assess_risk(state.get("question") or "")
    if level == "uncertain" and get_settings().crisis_use_llm:
        level = await _classify(state.get("question") or "", config)
    elif level == "uncertain":
        level = "crisis"
    risk = "crisis" if level == "crisis" else "ok"
    log.info("safety_checked", risk=risk, session_id=state.get("session_id"),
             elapsed_ms=round((monotonic() - started) * 1000))
    return {"risk": risk}


def route_after_safety(state: dict) -> str:
    return "crisis" if state.get("risk") == "crisis" else "ok"


async def crisis_reply(state: dict, config=None) -> dict:
    emit({"type": "token", "t": CRISIS_TEMPLATE})
    return {"answer": CRISIS_TEMPLATE, "risk": "crisis", "latency_ms": 0}
