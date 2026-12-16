from app.domain.cards import CARDS
from app.domain.shuffle import cut_deck, shuffle_deck


def _deck():
    return [{"card_id": card_id, "orientation": "upright"} for card_id in CARDS]


def test_shuffle_keeps_every_card():
    original = _deck()
    shuffled = shuffle_deck([dict(card) for card in original])
    assert len(shuffled) == 78
    assert {card["card_id"] for card in shuffled} == set(CARDS)
    assert all(card["orientation"] in {"upright", "reversed"} for card in shuffled)


def test_cut_rotates_the_deck():
    deck = _deck()
    cut = cut_deck(deck, 10)
    assert cut[0]["card_id"] == deck[10]["card_id"]
    assert cut[-1]["card_id"] == deck[9]["card_id"]
    assert [card["card_id"] for card in cut] == [card["card_id"] for card in deck[10:] + deck[:10]]
