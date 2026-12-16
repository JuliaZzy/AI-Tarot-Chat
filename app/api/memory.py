from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import current_user, get_db
from app.core.runtime import get_runtime
from app.db.models import User
from app.memory.repository import archive_fact, clear_memory, list_episodes, list_facts, memory_revision

router = APIRouter(prefix="/memory", tags=["memory"])


def _fact(row) -> dict:
    return {
        "id": row.id,
        "category": row.category,
        "content": row.content,
        "valid_until": row.valid_until.isoformat() if row.valid_until else None,
        "updated_at": row.updated_at.isoformat(),
    }


@router.get("/revision")
async def revision(user: User = Depends(current_user), db: AsyncSession = Depends(get_db)):
    return {"revision": await memory_revision(db, user.id)}


@router.get("")
async def show_memory(user: User = Depends(current_user), db: AsyncSession = Depends(get_db)):
    facts = await list_facts(db, user.id)
    episodes = await list_episodes(db, user.id)
    return {
        "facts": [_fact(row) for row in facts],
        "episodes": [
            {"id": row.id, "session_id": str(row.session_id), "summary": row.summary, "created_at": row.created_at.isoformat()}
            for row in episodes
        ],
    }


@router.get("/facts")
async def show_facts(user: User = Depends(current_user), db: AsyncSession = Depends(get_db)):
    return {"facts": [_fact(row) for row in await list_facts(db, user.id)]}


@router.delete("/facts/{fact_id}")
async def remove_fact(fact_id: int, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)):
    if not await archive_fact(db, user.id, fact_id):
        raise HTTPException(404, "事实不存在")
    return {"deleted": fact_id}


@router.delete("")
async def wipe(user: User = Depends(current_user), db: AsyncSession = Depends(get_db)):
    session_ids = await clear_memory(db, user.id)
    store = get_runtime().store
    for session_id in session_ids:
        await store.delete(f"sess_sum:{session_id}")
    return {"cleared": True}
