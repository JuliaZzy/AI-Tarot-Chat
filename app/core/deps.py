import uuid

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.runtime import get_runtime
from app.core.security import read_user_id
from app.db.models import User
from app.memory.repository import get_user_by_name

bearer = HTTPBearer(auto_error=False)


async def get_db():
    async with get_runtime().session_factory() as session:
        yield session


async def current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: AsyncSession = Depends(get_db),
) -> User:
    settings = get_settings()
    if credentials is not None:
        try:
            user_id = read_user_id(credentials.credentials)
            user = await db.get(User, user_id)
        except Exception as exc:
            raise HTTPException(401, "登录已失效") from exc
        if user is None:
            raise HTTPException(401, "登录已失效")
        return user
    if settings.auth_required:
        raise HTTPException(401, "请先登录")
    user = await get_user_by_name(db, settings.local_username)
    if user is None:
        raise HTTPException(500, "本地用户不存在")
    return user


async def limited_user(user: User = Depends(current_user)) -> User:
    count = await get_runtime().store.incr(f"rate:{user.id}", 60)
    if count > get_settings().rate_limit_per_minute:
        raise HTTPException(429, "请求过于频繁，请稍后再试")
    return user


def parse_uuid(value: str, message: str = "标识不合法") -> uuid.UUID:
    try:
        return uuid.UUID(value)
    except ValueError as exc:
        raise HTTPException(400, message) from exc
