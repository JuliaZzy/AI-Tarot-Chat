from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_db
from app.core.security import create_token, hash_password, verify_password
from app.db.models import User
from app.memory.repository import get_user_by_name
from app.schemas.api import LoginIn

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register")
async def register(body: LoginIn, db: AsyncSession = Depends(get_db)):
    username = body.username.strip()
    if await get_user_by_name(db, username) is not None:
        raise HTTPException(409, "用户名已存在")
    user = User(username=username, password_hash=hash_password(body.password))
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return {"access_token": create_token(user.id), "token_type": "bearer", "username": user.username}


@router.post("/login")
async def login(body: LoginIn, db: AsyncSession = Depends(get_db)):
    user = await get_user_by_name(db, body.username.strip())
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "用户名或密码不正确")
    return {"access_token": create_token(user.id), "token_type": "bearer", "username": user.username}
