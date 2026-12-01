async def _picked(client, count=1):
    spread_id = "single_card" if count == 1 else "three_card_time"
    created = await client.post("/draws", json={"question": "今天注意什么", "spread_id": spread_id})
    assert created.status_code == 200, created.text
    body = created.json()
    draw_id = body["draw_id"]
    assert (await client.post(f"/draws/{draw_id}/shuffle")).status_code == 200
    numbers = [8] if count == 1 else [8, 36, 72]
    picked = await client.post(f"/draws/{draw_id}/pick", json={"numbers": numbers})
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
    assert "逐牌" in reading.json()["content"]
    history = await client.get("/history/draws")
    assert history.json()["draws"][0]["id"] == created["draw_id"]
    detail = await client.get(f"/history/draws/{created['draw_id']}")
    assert detail.status_code == 200, detail.text
    assert "逐牌" in detail.json()["reading"]["content"]


async def test_incremental_pick_and_card_search(client):
    created = await client.post("/draws", json={"question": "事业会如何", "spread_id": "three_card_time"})
    assert created.status_code == 200, created.text
    draw_id = created.json()["draw_id"]
    assert (await client.post(f"/draws/{draw_id}/shuffle")).status_code == 200
    first = await client.post(f"/draws/{draw_id}/pick", json={"numbers": [8]})
    assert first.status_code == 200, first.text
    assert first.json()["state"] == "picking"
    assert first.json()["picked_count"] == 1
    assert len(first.json()["cards"]) == 1
    assert (await client.post(f"/draws/{draw_id}/shuffle")).status_code == 409
    duplicate = await client.post(f"/draws/{draw_id}/pick", json={"numbers": [8]})
    assert duplicate.status_code == 400
    assert (await client.post(f"/draws/{draw_id}/pick", json={"numbers": [9]})).status_code == 200
    done = await client.post(f"/draws/{draw_id}/pick", json={"numbers": [10]})
    assert done.status_code == 200, done.text
    assert done.json()["state"] == "picked"
    assert len(done.json()["cards"]) == 3
    history = await client.get("/history/draws")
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


async def test_shuffle_locked_after_pick(client):
    created, _picked_body = await _picked(client)
    again = await client.post(f"/draws/{created['draw_id']}/shuffle")
    assert again.status_code == 409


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


async def test_login_and_spreads(client):
    spreads = await client.get("/spreads")
    ids = {item["id"] for item in spreads.json()["spreads"]}
    assert {"single_card", "horseshoe", "celtic_cross", "year_ahead"} <= ids
    login = await client.post("/auth/login", json={"username": "local", "password": "local"})
    assert login.status_code == 200
    token = login.json()["access_token"]
    me = await client.get("/history/draws", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    bad = await client.get("/history/draws", headers={"Authorization": "Bearer not-a-token"})
    assert bad.status_code == 401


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
    assert "逐牌" in body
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
