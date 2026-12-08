from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import wechat
from app.core.deps import get_db
from app.core.security import create_token
from app.memory.repository import upsert_wechat_user
from app.schemas.api import WechatLoginIn

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/wechat")
async def wechat_login(body: WechatLoginIn, db: AsyncSession = Depends(get_db)):
    identity = await wechat.exchange_code(body.code.strip())
    user = await upsert_wechat_user(db, identity.openid, identity.unionid)
    return {"access_token": create_token(user.id), "token_type": "bearer"}
