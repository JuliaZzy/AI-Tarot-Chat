import hashlib
import secrets

from fastapi import APIRouter, Depends
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import douyin, wechat
from app.core.config import get_settings
from app.core.deps import get_db
from app.core.security import create_token
from app.memory.repository import get_user_by_openid, upsert_wechat_user
from app.db.models import User
from app.domain.errors import AppError
from app.schemas.api import GuestLoginIn, WechatLoginIn

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/wechat")
async def wechat_login(body: WechatLoginIn, db: AsyncSession = Depends(get_db)):
    identity = await wechat.exchange_code(body.code.strip())
    user = await upsert_wechat_user(db, identity.openid, identity.unionid)
    return {"access_token": create_token(user.id), "token_type": "bearer"}


def _identity(provider: str, value: str) -> str:
    return provider + ":" + hashlib.sha256(value.encode()).hexdigest()[:60]


async def _platform_user(db: AsyncSession, identity: str) -> User:
    user = await get_user_by_openid(db, identity)
    if user is None:
        user = User(openid=identity)
        db.add(user)
        try:
            await db.commit()
        except IntegrityError:
            await db.rollback()
            user = await get_user_by_openid(db, identity)
            if user is None:
                raise
        await db.refresh(user)
    return user


@router.post("/douyin")
async def douyin_login(body: WechatLoginIn, db: AsyncSession = Depends(get_db)):
    identity = await douyin.exchange_code(body.code.strip())
    user = await _platform_user(db, _identity("dy", get_settings().douyin_app_id + ":" + identity.openid))
    return {"access_token": create_token(user.id), "token_type": "bearer"}


@router.post("/guest")
async def guest_login(body: GuestLoginIn, db: AsyncSession = Depends(get_db)):
    # A server-generated 256-bit bearer credential restores only this visitor's data.
    # Never use a device ID or a shared development account as an identity.
    resume_key = body.resume_key or secrets.token_hex(32)
    identity = _identity("web", resume_key)
    if body.resume_key:
        user = await get_user_by_openid(db, identity)
        if user is None:
            raise AppError("访客凭证已失效，请清除本站数据后重试", 401)
    else:
        user = await _platform_user(db, identity)
    return {"access_token": create_token(user.id), "token_type": "bearer", "resume_key": resume_key}
