import base64
import hashlib
import json

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import get_settings
from app.domain.cards import CARDS
from app.domain.errors import DrawError

DECK_TTL = 3600
_CARD_IDS = set(CARDS)
_OPEN = "抽牌已过期，请重新开始"


def _fernet() -> Fernet:
    settings = get_settings()
    raw = (settings.deck_key or "").strip()
    if raw:
        return Fernet(raw.encode())
    digest = hashlib.sha256(settings.jwt_secret.encode()).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def seal(payload: dict) -> str:
    return _fernet().encrypt(json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode()).decode()


def unseal(token: str, ttl: int = DECK_TTL) -> dict:
    if not token or not isinstance(token, str):
        raise DrawError(_OPEN, 404)
    try:
        raw = _fernet().decrypt(token.encode(), ttl=ttl)
        data = json.loads(raw)
    except (InvalidToken, ValueError, TypeError, json.JSONDecodeError) as exc:
        raise DrawError(_OPEN, 404) from exc
    if not isinstance(data, dict):
        raise DrawError(_OPEN, 404)
    return data


def open_draw(token: str, user_id: str, draw_id: str) -> dict:
    data = unseal(token)
    if data.get("user_id") != user_id or data.get("draw_id") != draw_id:
        raise DrawError(_OPEN, 404)
    _validate_payload(data)
    return data


def _validate_payload(data: dict) -> None:
    deck = data.get("deck")
    if deck is None:
        if data.get("state") != "picked":
            raise DrawError(_OPEN, 404)
        return
    if not isinstance(deck, list) or len(deck) != 78:
        raise DrawError(_OPEN, 404)
    seen: set[str] = set()
    for card in deck:
        if not isinstance(card, dict):
            raise DrawError(_OPEN, 404)
        card_id = card.get("card_id")
        orientation = card.get("orientation")
        if card_id not in _CARD_IDS or card_id in seen or orientation not in {"upright", "reversed"}:
            raise DrawError(_OPEN, 404)
        seen.add(card_id)
