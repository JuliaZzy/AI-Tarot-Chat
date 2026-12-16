from app.db.models import ChatSession
from app.memory.repository import apply_fact_ops, list_facts


async def test_fact_ops_drop_foreign_ids_and_duplicate_adds(runtime):
    from sqlalchemy import select

    from app.db.models import User

    async with runtime.session_factory() as db:
        user = (await db.execute(select(User))).scalar_one()
        session = ChatSession(user_id=user.id)
        db.add(session)
        await db.commit()
        await db.refresh(session)
        added = await apply_fact_ops(
            db,
            user.id,
            session.id,
            [
                {"op": "add", "category": "event", "content": "正在面试", "valid_until": "2026-12-20"},
                {"op": "add", "category": "event", "content": "正在面试"},
                {"op": "update", "id": 99999, "content": "不存在的事实"},
                {"op": "delete", "id": 99999},
            ],
        )
        facts = await list_facts(db, user.id)
    assert added == 1
    assert len(facts) == 1
    assert facts[0].content == "正在面试"
    assert facts[0].valid_until.isoformat() == "2026-12-20"
