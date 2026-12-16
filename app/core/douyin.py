"""Exchange a single-use Douyin login code; credentials never leave the server."""
import asyncio
import json
from dataclasses import dataclass
from urllib.request import Request, urlopen

from app.core.config import get_settings
from app.domain.errors import AppError


@dataclass(frozen=True)
class DouyinIdentity:
    openid: str


def _fetch(body: dict) -> dict:
    request = Request(
        "https://developer.toutiao.com/api/apps/v2/jscode2session",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urlopen(request, timeout=10) as response:
        return json.loads(response.read().decode())


async def exchange_code(code: str) -> DouyinIdentity:
    settings = get_settings()
    if not settings.douyin_app_id or not settings.douyin_app_secret:
        raise AppError("未配置抖音小程序密钥", 503)
    try:
        payload = await asyncio.to_thread(_fetch, {
            "appid": settings.douyin_app_id, "secret": settings.douyin_app_secret, "code": code,
        })
    except (OSError, TimeoutError, ValueError):
        raise AppError("暂时无法连接抖音", 502) from None
    if not isinstance(payload, dict):
        raise AppError("抖音登录失败，请重试", 401)
    data = payload.get("data")
    if payload.get("err_no") != 0 or not isinstance(data, dict):
        raise AppError("抖音登录失败，请重试", 401)
    openid = data.get("openid")
    if not isinstance(openid, str) or not openid:
        raise AppError("请先登录抖音后重试", 401)
    return DouyinIdentity(openid=openid)
