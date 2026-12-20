import uuid

import structlog
from langchain_core.messages import HumanMessage

from app.core.config import get_settings
from app.core.runtime import get_runtime
from app.core.tasks import spawn
from app.llm.client import current_llm, llm_slot
from app.llm.prompting import SUMMARY_PROMPT
from app.llm.text import message_text
from app.llm.tracing import graph_config, model_run_config
from app.memory import repository as repo

log = structlog.get_logger()


async def run_memory(user_id: str, session_id: str, *, force: bool) -> None:
    runtime = get_runtime()
    config = graph_config(thread_id=f"memory:{session_id}", user_id=user_id, session_id=session_id, name="memory")
    try:
        await runtime.memory_graph.ainvoke(
            {"user_id": user_id, "session_id": session_id, "force": force},
            config,
        )
    except Exception:
        log.warning("memory_graph_failed", session_id=session_id)
        await runtime.store.delete(f"lock:consolidate:{session_id}")
        async with runtime.session_factory() as db:
            await repo.set_session_status(db, uuid.UUID(session_id), "active", only_from="closing")


async def kick_idle_memory(user_id: uuid.UUID) -> None:
    runtime = get_runtime()
    cutoff = repo.idle_cutoff(get_settings().session_idle_minutes)
    async with runtime.session_factory() as db:
        session_ids = await repo.idle_sessions(db, user_id, cutoff)
    for session_id in session_ids:
        spawn(run_memory(str(user_id), str(session_id), force=False))


async def summarize_turn(session_id: str, user_id: str, question: str, answer: str, brief: str) -> None:
    runtime = get_runtime()
    llm = current_llm(temperature=0.2, role="fast")
    config = graph_config(thread_id=f"summary:{session_id}", user_id=user_id, session_id=session_id, name="summary")
    prompt = f"{SUMMARY_PROMPT}\n\n问题：{question}\n牌面：{brief or '无'}\n解读：{answer}"
    try:
        async with llm_slot(background=True):
            response = await llm.ainvoke([HumanMessage(content=prompt)], model_run_config(config))
        text = message_text(response.content).strip()[:400]
        if len(text) < 10:
            return
        await runtime.store.append_capped(f"sess_sum:{session_id}", text, limit=6, ttl=86400)
        async with runtime.session_factory() as db:
            session = await db.get(repo.ChatSession, uuid.UUID(session_id))
            if session is None or session.skip_memory:
                return
            session.summary = text if not session.summary else (session.summary + "\n" + text)[-2000:]
            await db.commit()
    except Exception:
        log.warning("turn_summary_failed", session_id=session_id)
