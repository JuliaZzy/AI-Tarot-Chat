import pytest

from app.core.config import get_settings
from app.domain.deck_token import open_draw, seal, unseal
from app.domain.draw_session import DrawSession
from app.domain.errors import DrawError


def test_token_roundtrip_hides_card_ids():
    session = DrawSession()
    created = session.create(
        user_id="u",
        session_id="s",
        spread_id="single_card",
        question="今天注意什么",
        intent=None,
        shuffle=True,
    )
    token = created["token"]
    assert "the_fool" not in token
    data = unseal(token)
    assert data["draw_id"] == created["draw_id"]
    assert len(data["deck"]) == 78
    opened = open_draw(token, "u", created["draw_id"])
    assert opened["state"] == "shuffled"


def test_token_rejects_tampering_and_other_users():
    session = DrawSession()
    created = session.create(
        user_id="u",
        session_id="s",
        spread_id="single_card",
        question="今天注意什么",
        intent=None,
    )
    with pytest.raises(DrawError):
        unseal(created["token"][:-2] + "xx")
    with pytest.raises(DrawError):
        open_draw(created["token"], "other", created["draw_id"])
    with pytest.raises(DrawError):
        unseal(created["token"], ttl=-1)


def test_shuffle_and_pick_stay_in_the_token():
    session = DrawSession()
    created = session.create(
        user_id="u",
        session_id="s",
        spread_id="three_card_time",
        question="接下来会怎样",
        intent=None,
    )
    shuffled = session.shuffle(created["token"], "u", created["draw_id"])
    first = session.pick(shuffled["token"], "u", created["draw_id"], [3])
    assert first["state"] == "picking"
    assert first["cards"][0]["position"] == "past"
    done = session.pick(first["token"], "u", created["draw_id"], [1, 2])
    assert done["state"] == "picked"
    assert "deck" not in done
    with pytest.raises(DrawError):
        session.shuffle(first["token"], "u", created["draw_id"])


def test_missing_deck_key_derives_from_jwt(monkeypatch):
    monkeypatch.setattr(get_settings(), "deck_key", "")
    payload = {"draw_id": "d", "user_id": "u", "state": "created", "deck": []}
    assert unseal(seal(payload))["draw_id"] == "d"
