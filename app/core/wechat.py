import asyncio
import json
from dataclasses import dataclass
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import urlopen

import structlog

from app.core.config import get_settings
from app.domain.errors import AppError

log = structlog.get_logger()


@dataclass(frozen=True)
class WechatIdentity:
    openid: str
    unionid: str | None


def _fetch(url: str) -> dict:
    with urlopen(url, timeout=10) as response:
        return json.loads(response.read().decode())


async def exchange_code(code: str) -> WechatIdentity:
    settings = get_settings()
    if not settings.wechat_app_id or not settings.wechat_app_secret:
        raise AppError("未配置微信小程序密钥", 500)
    query = urlencode(
        {
            "appid": settings.wechat_app_id,
            "secret": settings.wechat_app_secret,
            "js_code": code,
            "grant_type": "authorization_code",
        }
    )
    url = "https://api.weixin.qq.com/sns/jscode2session?" + query
    try:
        payload = await asyncio.to_thread(_fetch, url)
    except (OSError, URLError, TimeoutError, json.JSONDecodeError):
        log.warning("wechat_login_unreachable")
        raise AppError("暂时无法连接微信", 502) from None
    if not isinstance(payload, dict):
        raise AppError("微信登录失败，请重试", 401)
    errcode = int(payload.get("errcode") or 0)
    openid = payload.get("openid")
    if errcode or not isinstance(openid, str) or not openid:
        log.warning("wechat_login_rejected", errcode=errcode)
        raise AppError("微信登录失败，请重试", 401)
    unionid = payload.get("unionid")
    return WechatIdentity(openid=openid, unionid=unionid if isinstance(unionid, str) and unionid else None)
