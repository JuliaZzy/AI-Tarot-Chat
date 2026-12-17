import re
import uuid
from pathlib import Path

import structlog
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from langgraph.types import Command

from app.core.deps import current_user, limited_user
from app.core.runtime import get_runtime
from app.db.models import User
from app.domain.spreads import SPREADS
from app.domain.stamp import stamp
from app.graphs.recommend.nodes import focus_line, understand_intent
from app.graphs.safety import safety_check
from app.llm.prompting import CRISIS_TEMPLATE
from app.llm.tracing import graph_config
from app.schemas.api import RecommendIn, ResumeIn

log = structlog.get_logger()
router = APIRouter(prefix="/spreads", tags=["spreads"])
_IMAGE_NAME = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*\.jpe?g")
_IMAGE_ROOT = Path(__file__).resolve().parents[2] / "assets" / "spread"


def _public_spreads() -> list[dict]:
    return [spread.public() for spread in SPREADS.values()]


@router.get("/revision")
async def spreads_revision():
    return {"revision": stamp(_public_spreads())}


@router.get("")
async def list_spreads():
    return {"spreads": _public_spreads()}


@router.get("/images/{name}")
async def spread_image(name: str):
    if not _IMAGE_NAME.fullmatch(name):
        raise HTTPException(404, "没有这张牌阵图")
    root = _IMAGE_ROOT.resolve()
    stem = name.rsplit(".", 1)[0]
    for ext in (".jpg", ".jpeg"):
        path = (root / f"{stem}{ext}").resolve()
        if path.parent == root and path.is_file():
            kind = "image/png" if path.read_bytes()[:8].startswith(b"\x89PNG") else "image/jpeg"
            return FileResponse(path, media_type=kind)
    raise HTTPException(404, "没有这张牌阵图")


def _interrupt_question(result) -> str | None:
    if not isinstance(result, dict):
        return None
    raw = result.get("__interrupt__")
    if not raw:
        return None
    first = raw[0]
    value = getattr(first, "value", None)
    if isinstance(value, dict) and value.get("question"):
        return value["question"]
    return None


async def _question_from_state(graph, config, result) -> str | None:
    found = _interrupt_question(result)
    if found:
        return found
    snapshot = await graph.aget_state(config)
    interrupts = list(getattr(snapshot, "interrupts", None) or [])
    for task in getattr(snapshot, "tasks", ()) or ():
        interrupts.extend(getattr(task, "interrupts", ()) or [])
    for item in interrupts:
        value = getattr(item, "value", None)
        if isinstance(value, dict) and value.get("question"):
            return value["question"]
    return None


def _payload(result: dict, rec_id: str) -> dict:
    if result.get("risk") == "crisis":
        return {"status": "crisis", "rec_id": rec_id, "message": result.get("answer")}
    return {
        "status": "ok",
        "rec_id": rec_id,
        "intent": result.get("intent") or {},
        "recommendations": result.get("recommendations") or [],
        "focus": result.get("focus") or "",
    }


@router.post("/focus")
async def shorten_focus(body: RecommendIn, user: User = Depends(limited_user)):
    question = " ".join(body.question.split())
    if not question:
        raise HTTPException(400, "请输入问题")
    config = graph_config(thread_id=str(uuid.uuid4()), user_id=str(user.id), session_id=None, name="focus")
    checked = await safety_check({"question": question}, config)
    if checked.get("risk") == "crisis":
        return {"status": "crisis", "focus": "", "message": CRISIS_TEMPLATE}
    if len(question) <= 20:
        return {"status": "ok", "focus": question}
    result = await understand_intent({"question": question, "clarifications": []}, config)
    return {
        "status": "ok",
        "focus": focus_line({"question": question, "intent": result.get("intent") or {}}),
    }


@router.post("/recommend")
async def recommend(body: RecommendIn, user: User = Depends(limited_user)):
    question = body.question.strip()
    if not question:
        raise HTTPException(400, "请输入问题")
    rec_id = str(uuid.uuid4())
    graph = get_runtime().recommend_graph
    config = graph_config(thread_id=rec_id, user_id=str(user.id), session_id=None, name="recommend")
    try:
        result = await graph.ainvoke(
            {"user_id": str(user.id), "question": question, "clarifications": [], "clarify_count": 0},
            config,
        )
    except Exception as exc:
        log.warning("recommend_failed", error=type(exc).__name__)
        raise HTTPException(503, "暂时无法推荐牌阵") from exc
    question_back = await _question_from_state(graph, config, result)
    if question_back:
        return {"status": "need_clarification", "rec_id": rec_id, "question": question_back}
    return _payload(result, rec_id)


@router.post("/recommend/{rec_id}/resume")
async def resume(rec_id: str, body: ResumeIn, user: User = Depends(current_user)):
    graph = get_runtime().recommend_graph
    config = graph_config(thread_id=rec_id, user_id=str(user.id), session_id=None, name="recommend")
    snapshot = await graph.aget_state(config)
    if not snapshot.values and not getattr(snapshot, "tasks", None):
        raise HTTPException(409, "推荐已过期，请重新开始")
    if snapshot.values.get("user_id") != str(user.id):
        raise HTTPException(404, "推荐不存在")
    try:
        result = await graph.ainvoke(Command(resume=body.answer), config)
    except Exception as exc:
        log.warning("recommend_resume_failed", error=type(exc).__name__)
        raise HTTPException(503, "暂时无法继续推荐") from exc
    question_back = await _question_from_state(graph, config, result)
    if question_back:
        return {"status": "need_clarification", "rec_id": rec_id, "question": question_back}
    return _payload(result, rec_id)
