from app.domain.cards import CARDS
from app.domain.errors import AppError
from app.domain.spreads import SPREADS


def validate_draw(spread_id: str, cards: list[dict]) -> None:
    spread = SPREADS.get(spread_id)
    if spread is None:
        raise AppError("牌阵不存在")
    if len(cards) != len(spread.positions):
        raise AppError("牌数要等于牌阵的位置数")
    expected = {position.id for position in spread.positions}
    positions = [card["position"] for card in cards]
    if len(set(positions)) != len(positions) or set(positions) != expected:
        raise AppError("位置不属于该牌阵或有重复")
    card_ids = [card["card_id"] for card in cards]
    if len(set(card_ids)) != len(card_ids):
        raise AppError("牌不能重复")
    for card in cards:
        if card["card_id"] not in CARDS:
            raise AppError("牌不存在")
        if card["orientation"] not in ("upright", "reversed"):
            raise AppError("正逆位不合法")


def order_cards(spread_id: str, cards: list[dict]) -> list[dict]:
    spread = SPREADS[spread_id]
    by_position = {card["position"]: card for card in cards}
    return [by_position[position.id] for position in spread.positions]
