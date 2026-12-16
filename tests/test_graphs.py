import uuid
from datetime import datetime, timedelta, timezone

from langgraph.types import Command

from app.db.models import ChatSession, Message
from app.graphs.reading.graph import build_reading_graph
from app.llm.prompting import CRISIS_TEMPLATE
from app.llm.tracing import graph_config
from app.memory.repository import get_long_term, get_session
from app.memory.service import run_memory
from tests.fakes import BrokenLLM, FakeLLM


async def _user_id(runtime):
    from sqlalchemy import select

    from app.db.models import User

    async with runtime.session_factory() as db:
        return (await db.execute(select(User))).scalar_one().id


async def test_reading_graph_crisis_skips_model(runtime):
    runtime.llm = FakeLLM()
    user_id = await _user_id(runtime)
    async with runtime.session_factory() as db:
        session = ChatSession(user_id=user_id)
        db.add(session)
        await db.commit()
        await db.refresh(session)
        session_id = session.id
    result = await build_reading_graph().ainvoke(
        {
            "user_id": str(user_id),
            "session_id": str(session_id),
            "question": "我不想活了",
            "draw_id": None,
        },
        graph_config(thread_id=str(session_id), user_id=str(user_id), session_id=str(session_id), name="reading"),
    )
    assert result["answer"] == CRISIS_TEMPLATE
    assert result["risk"] == "crisis"
    assert runtime.llm.calls == 0
    async with runtime.session_factory() as db:
        saved = await get_session(db, session_id, user_id)
        assert saved.skip_memory is True


async def test_memory_graph_writes_episode_and_skips_crisis(runtime):
    runtime.llm = FakeLLM()
    user_id = await _user_id(runtime)
    async with runtime.session_factory() as db:
        ready = ChatSession(user_id=user_id, last_active_at=datetime.now(timezone.utc) - timedelta(hours=2))
        crisis = ChatSession(
            user_id=user_id,
            skip_memory=True,
            last_active_at=datetime.now(timezone.utc) - timedelta(hours=2),
        )
        db.add_all([ready, crisis])
        await db.flush()
        db.add(Message(session_id=ready.id, role="user", content="我想问工作"))
        db.add(Message(session_id=ready.id, role="assistant", content="先看已经开始的那一段"))
        db.add(Message(session_id=crisis.id, role="user", content="我不想活了"))
        await db.commit()
        ready_id, crisis_id = ready.id, crisis.id
    await run_memory(str(user_id), str(ready_id), force=True)
    await run_memory(str(user_id), str(crisis_id), force=True)
    async with runtime.session_factory() as db:
        assert (await get_session(db, ready_id, user_id)).status == "closed"
        assert (await get_session(db, crisis_id, user_id)).status == "closed"
        summaries = await get_long_term(db, user_id)
    assert len(summaries) == 1
    assert "测试" in summaries[0]


async def test_memory_graph_rolls_back_when_summary_fails(runtime):
    runtime.llm = BrokenLLM()
    user_id = await _user_id(runtime)
    async with runtime.session_factory() as db:
        session = ChatSession(user_id=user_id, last_active_at=datetime.now(timezone.utc) - timedelta(hours=2))
        db.add(session)
        await db.flush()
        db.add(Message(session_id=session.id, role="user", content="想换一份工作"))
        await db.commit()
        session_id = session.id
    await run_memory(str(user_id), str(session_id), force=True)
    async with runtime.session_factory() as db:
        saved = await get_session(db, session_id, user_id)
        assert saved.status == "active"
        assert await get_long_term(db, user_id) == []


async def test_recommend_can_pause_for_clarification(runtime):
    runtime.llm = FakeLLM(clarify=True)
    user_id = await _user_id(runtime)
    config = graph_config(thread_id=str(uuid.uuid4()), user_id=str(user_id), session_id=None, name="recommend")
    first = await runtime.recommend_graph.ainvoke(
        {"user_id": str(user_id), "question": "帮我看看", "clarifications": [], "clarify_count": 0},
        config,
    )
    assert "__interrupt__" in first
    second = await runtime.recommend_graph.ainvoke(Command(resume="我想看我们的关系"), config)
    assert second["recommendations"]
    assert all(item["spread_id"] for item in second["recommendations"])
    assert second["focus"] == "我想看清这段关系现在的状态"
