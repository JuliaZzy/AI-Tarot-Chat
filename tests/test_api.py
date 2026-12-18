import asyncio

import pytest

from app.domain.deck_token import unseal


async def _history_draw(client, draw_id):
    history = None
    for _ in range(80):
        history = await client.get("/history/draws")
        draws = history.json().get("draws") or []
        if draws and draws[0]["id"] == draw_id:
            return history
        await asyncio.sleep(0.02)
    raise AssertionError(history.text if history is not None else "history missing")


@pytest.mark.parametrize("prepare_shuffle", [False, True])
async def test_create_can_prepare_first_shuffle(client, runtime, prepare_shuffle):
    response = await client.post("/draws", json={
        "question": "今天注意什么", "spread_id": "single_card", "shuffle": prepare_shuffle,
    })
    assert response.status_code == 200
    created = response.json()
    draw_id = created["draw_id"]
    assert created["state"] == ("shuffled" if prepare_shuffle else "created")
    stored = unseal(created["token"])
    assert "the_fool" not in created["token"]
    assert len(stored["deck"]) == 78
    assert len({card["card_id"] for card in stored["deck"]}) == 78
    assert await runtime.store.get(f"draw:{draw_id}") is None
    cut = await client.post(f"/draws/{draw_id}/cut", json={"token": created["token"]})
    assert cut.status_code == (200 if prepare_shuffle else 409)
    if prepare_shuffle:
        locked = await client.post(f"/draws/{draw_id}/shuffle", json={"token": cut.json()["token"]})
        assert locked.status_code == 409


async def _picked(client, count=1):
    spread_id = "single_card" if count == 1 else "three_card_time"
    created = await client.post("/draws", json={"question": "今天注意什么", "spread_id": spread_id})
    assert created.status_code == 200, created.text
    body = created.json()
    draw_id = body["draw_id"]
    shuffled = await client.post(f"/draws/{draw_id}/shuffle", json={"token": body["token"]})
    assert shuffled.status_code == 200, shuffled.text
    body["token"] = shuffled.json()["token"]
    numbers = [8] if count == 1 else [8, 36, 72]
    picked = await client.post(
        f"/draws/{draw_id}/pick",
        json={"token": body["token"], "numbers": numbers},
    )
    assert picked.status_code == 200, picked.text
    return body, picked.json()


async def test_online_draw_and_reading(client):
    created, picked = await _picked(client)
    card = picked["cards"][0]
    assert card["name"]
    assert card["image"].startswith("/cards/")
    assert card["orientation"] in {"upright", "reversed"}
    reading = await client.post("/readings", json={"draw_id": created["draw_id"]})
    assert reading.status_code == 200, reading.text
    assert "解牌" in reading.json()["content"]
    history = await _history_draw(client, created["draw_id"])
    assert history.json()["draws"][0]["id"] == created["draw_id"]
    stamp = await client.get("/history/revision")
    assert stamp.status_code == 200, stamp.text
    again = await client.get("/history/revision")
    assert again.json()["revision"] == stamp.json()["revision"]
    assert stamp.json()["revision"].split(":")[0] == "1"
    detail = await client.get(f"/history/draws/{created['draw_id']}")
    assert detail.status_code == 200, detail.text
    assert "解牌" in detail.json()["reading"]["content"]


async def test_incremental_pick_and_card_search(client):
    created = await client.post("/draws", json={"question": "事业会如何", "spread_id": "three_card_time"})
    assert created.status_code == 200, created.text
    created_body = created.json()
    draw_id = created_body["draw_id"]
    shuffled = await client.post(f"/draws/{draw_id}/shuffle", json={"token": created_body["token"]})
    assert shuffled.status_code == 200, shuffled.text
    first = await client.post(
        f"/draws/{draw_id}/pick",
        json={"token": shuffled.json()["token"], "numbers": [8]},
    )
    assert first.status_code == 200, first.text
    assert first.json()["state"] == "picking"
    assert first.json()["picked_count"] == 1
    assert first.json()["numbers"] == [8]
    assert "cards" not in first.json()
    locked = await client.post(f"/draws/{draw_id}/shuffle", json={"token": first.json()["token"]})
    assert locked.status_code == 409
    duplicate = await client.post(
        f"/draws/{draw_id}/pick",
        json={"token": first.json()["token"], "numbers": [8]},
    )
    assert duplicate.status_code == 400
    overflow = await client.post(
        f"/draws/{draw_id}/pick",
        json={"token": first.json()["token"], "numbers": [9, 10, 11]},
    )
    assert overflow.status_code == 400
    done = await client.post(
        f"/draws/{draw_id}/pick",
        json={"token": first.json()["token"], "numbers": [9, 10]},
    )
    assert done.status_code == 200, done.text
    assert done.json()["state"] == "picked"
    assert len(done.json()["cards"]) == 3
    assert done.json()["cards"][0]["name"]
    assert done.json()["cards"][0]["image"].startswith("/cards/")
    history = await _history_draw(client, draw_id)
    assert history.json()["draws"][0]["id"] == draw_id

    hermit = await client.get("/cards", params={"q": "隐士"})
    assert hermit.status_code == 200, hermit.text
    assert hermit.json()["cards"][0]["id"] == "the_hermit"
    roman = await client.get("/cards", params={"q": "IX"})
    assert roman.json()["cards"][0]["id"] == "the_hermit"
    coins = await client.get("/cards", params={"q": "钱币"})
    assert coins.json()["total"] == 14
    assert {card["suit"] for card in coins.json()["cards"]} == {"pentacles"}
    cups = await client.get("/cards", params={"group": "cups"})
    assert cups.json()["total"] == 14
    assert (await client.get("/cards", params={"group": "nope"})).status_code == 400


async def test_followup_json(client):
    created, _picked_body = await _picked(client)
    reading = await client.post("/readings", json={"draw_id": created["draw_id"]})
    assert reading.status_code == 200, reading.text
    follow = await client.post(
        f"/sessions/{created['session_id']}/followups",
        json={"question": "那我可以先做哪一件小事", "stream": False},
    )
    assert follow.status_code == 200, follow.text
    assert follow.json()["content"]
    assert follow.json()["session_id"] == created["session_id"]
    again = await client.post(
        f"/sessions/{created['session_id']}/followups",
        json={"question": "那如果先放一放呢", "draw_id": created["draw_id"], "stream": False},
    )
    assert again.status_code == 200, again.text
    detail = await client.get(f"/history/draws/{created['draw_id']}")
    assert detail.status_code == 200, detail.text
    thread = detail.json()["followups"]
    assert [item["question"] for item in thread] == ["那我可以先做哪一件小事", "那如果先放一放呢"]
    assert all(item["content"] for item in thread)
    assert "解牌" in detail.json()["reading"]["content"]


async def test_replayed_token_keeps_the_first_saved_draw(client):
    created, picked = await _picked(client)
    await _history_draw(client, created["draw_id"])
    first = (await client.get(f"/history/draws/{created['draw_id']}")).json()["cards"]
    replay = await client.post(
        f"/draws/{created['draw_id']}/pick",
        json={"token": created["token"], "numbers": [9]},
    )
    assert replay.status_code == 200, replay.text
    await asyncio.sleep(0.05)
    saved = (await client.get(f"/history/draws/{created['draw_id']}")).json()["cards"]
    assert saved == first
    assert saved[0]["card_id"] == picked["cards"][0]["card_id"]


async def test_manual_draw_rejects_duplicates(client):
    session = await client.post("/sessions")
    assert session.status_code == 200, session.text
    response = await client.post(
        "/draws/manual",
        json={
            "session_id": session.json()["id"],
            "spread_id": "three_card_time",
            "question": "接下来会怎样",
            "cards": [
                {"position": "past", "card_id": "the_fool", "orientation": "upright"},
                {"position": "present", "card_id": "the_fool", "orientation": "reversed"},
                {"position": "future", "card_id": "the_star", "orientation": "upright"},
            ],
        },
    )
    assert response.status_code == 400


async def test_background_music(client):
    music = await client.get("/music/hypnotic-piano.mp3")
    assert music.status_code == 200, music.text
    assert music.headers["content-type"].startswith("audio/mpeg")
    assert music.content[:3] == b"ID3" or music.content[0] == 0xFF


async def test_login_and_spreads(client):
    spreads = await client.get("/spreads")
    listed = spreads.json()["spreads"]
    ids = {item["id"] for item in listed}
    assert {"single_card", "horseshoe", "celtic_cross", "year_ahead"} <= ids
    year = next(item for item in listed if item["id"] == "year_ahead")
    single = next(item for item in listed if item["id"] == "single_card")
    assert single["name_en"] == "Single Card"
    assert single["image"] == "/spreads/images/single-card.jpg"
    assert (await client.get("/spreads/images/not-a-spread.jpg")).status_code == 404
    assert year["positions"][0]["name_zh"] != "第1个月"
    assert "年" in year["positions"][0]["name_zh"] and year["positions"][0]["name_zh"].endswith("月")
    again = await client.post("/auth/wechat", json={"code": "tester"})
    assert again.status_code == 200
    assert again.json()["access_token"]
    me = await client.get("/history/draws")
    assert me.status_code == 200
    saved = client.headers.pop("authorization")
    missing = await client.get("/history/draws")
    client.headers["authorization"] = saved
    assert missing.status_code == 401
    bad = await client.get("/history/draws", headers={"Authorization": "Bearer not-a-token"})
    assert bad.status_code == 401


async def test_wechat_secret_required(monkeypatch):
    from app.core.config import get_settings
    from app.core.wechat import exchange_code
    from app.domain.errors import AppError

    monkeypatch.setattr(get_settings(), "wechat_app_secret", "")
    with pytest.raises(AppError) as caught:
        await exchange_code("code")
    assert caught.value.status == 500


async def test_reading_stream_and_recommend(client, runtime):
    from tests.fakes import FakeLLM

    created, _picked_body = await _picked(client, count=3)
    session_id = created["session_id"]
    async with client.stream(
        "POST",
        f"/sessions/{session_id}/readings",
        json={"question": "接下来三个月工作会怎样", "draw_id": created["draw_id"]},
    ) as response:
        body = (await response.aread()).decode()
    assert response.status_code == 200
    assert "token" in body
    assert "解牌" in body
    runtime.llm = FakeLLM(clarify=True)
    recommended = await client.post("/spreads/recommend", json={"question": "帮我看看"})
    assert recommended.status_code == 200, recommended.text
    payload = recommended.json()
    assert payload["status"] == "need_clarification"
    resumed = await client.post(
        f"/spreads/recommend/{payload['rec_id']}/resume",
        json={"answer": "我想看我们的关系"},
    )
    assert resumed.status_code == 200, resumed.text
    assert resumed.json()["status"] == "ok"
    assert resumed.json()["recommendations"]
    assert resumed.json()["focus"] == "帮我看看；我想看我们的关系"


@pytest.mark.parametrize("length", [20, 21, 25, 26])
async def test_focus_compresses_only_questions_over_25_characters(client, monkeypatch, length):
    import app.api.spreads as spreads_api

    question = "未来三个月我应该如何调整工作方向才能获得更好的发展机会"[:length]
    assert len(question) == length
    summary = "我该如何调整工作方向并获得更好发展"
    calls = []

    async def summarize(state, config):
        calls.append(state["question"])
        return {"intent": {"short_question": summary}}

    monkeypatch.setattr(spreads_api, "understand_intent", summarize)
    response = await client.post("/spreads/focus", json={"question": question})
    assert response.status_code == 200, response.text
    assert response.json() == {"status": "ok", "focus": summary if length > 25 else question}
    assert calls == ([question] if length > 25 else [])
    assert 15 <= len(summary) <= 20


async def test_cut_takes_the_top_card_as_significator():
    from app.domain.cards import CARDS
    from app.domain.deck_token import seal, unseal
    from app.domain.draw_session import DrawSession
    from app.domain.errors import DrawError

    session = DrawSession()
    created = session.create(
        user_id="u",
        session_id="s",
        spread_id="celtic_cross",
        question="看看这件事",
        intent=None,
    )
    draw_id = created["draw_id"]
    ids = list(CARDS)
    raw = unseal(created["token"])
    raw["deck"] = [{"card_id": card_id, "orientation": "upright"} for card_id in ids]
    raw["state"] = "shuffled"
    token = seal(raw)

    cut = session.cut(token, "u", draw_id, 10)
    assert cut["significator"]["card_id"] == ids[10]
    kept = unseal(cut["token"])
    assert kept["deck"][0]["card_id"] == ids[10]
    assert kept["reserved_numbers"] == [1]

    with pytest.raises(DrawError):
        session.pick(cut["token"], "u", draw_id, [1])
    taken = session.pick(cut["token"], "u", draw_id, [2])
    assert taken["cards"][0]["card_id"] == ids[11]

    plain = session.create(
        user_id="u",
        session_id="s",
        spread_id="three_card_time",
        question="接下来",
        intent=None,
    )
    other = unseal(plain["token"])
    other["state"] = "shuffled"
    skipped = session.cut(seal(other), "u", plain["draw_id"], 10)
    assert "significator" not in skipped


async def test_pick_follows_confirmed_number_order():
    from app.domain.cards import CARDS
    from app.domain.deck_token import seal, unseal
    from app.domain.draw_session import DrawSession
    from app.domain.errors import DrawError

    session = DrawSession()
    created = session.create(
        user_id="u",
        session_id="s",
        spread_id="three_card_time",
        question="接下来会怎样",
        intent=None,
    )
    draw_id = created["draw_id"]
    raw = unseal(created["token"])
    ids = list(CARDS)
    raw["deck"] = [{"card_id": card_id, "orientation": "upright"} for card_id in ids]
    raw["state"] = "shuffled"
    token = seal(raw)

    partial = session.pick(token, "u", draw_id, [3])
    assert partial["state"] == "picking"
    assert partial["used_numbers"] == [3]
    assert partial["cards"][0]["card_id"] == ids[2]
    assert partial["cards"][0]["position"] == "past"

    done = session.pick(partial["token"], "u", draw_id, [1, 2])
    assert done["state"] == "picked"
    assert [card["position"] for card in done["cards"]] == ["past", "present", "future"]
    assert [card["card_id"] for card in done["cards"]] == [ids[2], ids[0], ids[1]]
    assert "deck" not in done

    sealed = seal({**done, "state": "picked"})
    with pytest.raises(DrawError):
        session.pick(sealed, "u", draw_id, [4])


async def test_catalog_revisions_stay_stable_until_content_changes(client):
    spreads = await client.get("/spreads/revision")
    decks = await client.get("/decks/revision")
    cards = await client.get("/cards/revision")
    memory = await client.get("/memory/revision")
    assert spreads.status_code == 200, spreads.text
    assert decks.status_code == 200, decks.text
    assert cards.status_code == 200, cards.text
    assert memory.status_code == 200, memory.text
    assert (await client.get("/spreads/revision")).json() == spreads.json()
    assert (await client.get("/decks/revision")).json() == decks.json()
    assert decks.json()["decks"]["rider-waite"]
    assert (await client.get("/cards/revision")).json() == cards.json()
    assert memory.json()["revision"].startswith("0:")
    assert (await client.get("/decks/revision")).json()["revision"] != ""
    missing = await client.get("/decks/revision-missing")
    assert missing.status_code == 404


async def test_deck_faces(client):
    from app.domain.decks import DECKS, card_file

    listed = await client.get("/decks")
    assert listed.status_code == 200, listed.text
    body = listed.json()["decks"]
    assert [item["id"] for item in body] == [deck.id for deck in DECKS]
    assert body[0]["id"] == "rider-waite"
    assert len(body) == 9
    for deck, item in zip(DECKS, body):
        assert item["name"]
        assert item["cards"] == len(deck.files)
        assert card_file(deck.id, item["preview"]) is not None
        for card_id in deck.files:
            assert card_file(deck.id, card_id) is not None
    detail = await client.get("/decks/rider-waite")
    assert detail.status_code == 200, detail.text
    faces = detail.json()
    assert faces["name"] == "韦特"
    assert faces["cards"][0]["id"] == "the_fool"
    assert faces["cards"][0]["name"] == "愚人"
    assert len(faces["cards"]) == body[0]["cards"]
    etteilla = await client.get("/decks/etteilla")
    assert etteilla.status_code == 200
    assert all(item["id"] != "the_fool" for item in etteilla.json()["cards"])
    assert (await client.get("/decks/missing")).status_code == 404
    image = await client.get("/decks/marseille/cards/the_fool")
    assert image.status_code == 200
    assert image.headers["content-type"].startswith("image/")
    assert (await client.get("/decks/etteilla/cards/the_fool")).status_code == 404
    assert (await client.get("/decks/oswald-wirth/cards/wands_01")).status_code == 404
    assert (await client.get("/decks/missing/cards/the_fool")).status_code == 404
