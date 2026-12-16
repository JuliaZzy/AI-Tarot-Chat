import uuid

from fastapi import APIRouter, Depends, HTTPException

from app.core.deps import current_user, get_db
from app.core.tasks import spawn
from app.db.models import User
from app.memory.repository import create_session, get_session
from app.memory.service import kick_idle_memory, run_memory
from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/sessions", tags=["sessions"])


@router.post("")
async def open_session(user: User = Depends(current_user), db: AsyncSession = Depends(get_db)):
    await kick_idle_memory(user.id)
    session = await create_session(db, user.id)
    return {"id": str(session.id), "status": session.status}


@router.post("/{session_id}/close")
async def close_session(
    session_id: uuid.UUID,
    user: User = Depends(current_user),
    db: AsyncSession = Depends(get_db),
):
    session = await get_session(db, session_id, user.id)
    if session is None:
        raise HTTPException(404, "会话不存在")
    if session.status != "active":
        raise HTTPException(409, "会话不在进行中")
    spawn(run_memory(str(user.id), str(session.id), force=True))
    return {"id": str(session.id), "status": "closing"}
