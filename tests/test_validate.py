import pytest

from app.domain.errors import AppError
from app.domain.validate import validate_draw


def test_rejects_duplicate_cards():
    cards = [
        {"position": "past", "card_id": "the_fool", "orientation": "upright"},
        {"position": "present", "card_id": "the_fool", "orientation": "reversed"},
        {"position": "future", "card_id": "the_star", "orientation": "upright"},
    ]
    with pytest.raises(AppError, match="不能重复"):
        validate_draw("three_card_time", cards)


def test_rejects_unknown_card_and_position():
    with pytest.raises(AppError):
        validate_draw(
            "single_card",
            [{"position": "card", "card_id": "not_a_card", "orientation": "upright"}],
        )
    with pytest.raises(AppError):
        validate_draw(
            "single_card",
            [{"position": "past", "card_id": "the_fool", "orientation": "upright"}],
        )
