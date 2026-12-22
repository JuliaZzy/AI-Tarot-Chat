import asyncio
import json
import uuid
from unittest.mock import Mock

import pytest
from langchain_core.messages import AIMessage
from sqlalchemy import func, select

from app.api import readings
from app.core.security import read_user_id
from app.db.models import Reading
from app.llm.guard import check_output
from app.llm.prompting import system_for
from app.llm.sections import normalize_answer, reading_blocks


@pytest.mark.parametrize("n,style", [(1, "full"), (3, "full"), (7, "compact")])
def test_format_and_examples_are_cards_first(n, style):
    system = system_for(n, style)
    instructions, example = system.split("--- 示例开始 ---")
    for body in (instructions, example):
        assert body.index("\n## 解牌\n") < body.index("\n## 整体\n") < body.index("\n## 建议与反思\n")
    assert "第一行必须是「## 解牌」" in instructions
    assert "第一行是不是「## 解牌」" in system


def test_format_repairs_without_inventing_missing_content():
    answer = normalize_answer("##解牌\r\n###1\r\n第一张\r\n##整体\r\n您可以先看看\r\n##建议与反思\r\n- 好", follow=False)
    assert reading_blocks(answer, 1, final=True) == ["第一张", "你可以先看看", "- 好"]
    assert normalize_answer("## 整体\n## 你可以先看看", follow=True) == "你可以先看看"
    for bad in ("", "## 整体\n部分内容", answer.replace("第一张", ""), answer.replace("01", "02"),
                answer.replace("- 好", ""), answer + "\n### 02\n多余"):
        assert check_output(bad, 1, ["星星"])


async def create_job(client, *, cards=1):
    spread = "three_card_time" if cards == 3 else "single_card"
    draw = (await client.post("/draws", json={"question": "做点什么", "spread_id": spread, "shuffle": True})).json()
    did = draw["draw_id"]
    await client.post(f"/draws/{did}/pick", json={"token": draw["token"], "numbers": list(range(1, cards + 1))})
    job = await client.post("/client-jobs", json={"operation": "reading", "payload": {"draw_id": did}, "staged": True})
    uid = read_user_id(client.headers["Authorization"].split()[1])
    jid = job.json()["job_id"]
    return uuid.UUID(did), f"client-job:{uid}:{jid}", f"/client-jobs/{jid}/events"


async def test_sse_sections_are_closed_before_publication_and_replayed(client, runtime, monkeypatch):
    monkeypatch.setattr(readings, "_schedule", Mock())
    packets, advance = asyncio.Queue(), asyncio.Queue()

    class SlowModel:
        async def astream(self, messages, config=None):
            for part in ("## 解牌\r\n### 01\r\n第一张。\r\n### 0", "2\r\n第", "二张。\n### 03\n第",
                         "三张。\n## 整体\n您先想一想。\n## 建议与反思\n- 先做", "一件事。"):
                yield AIMessage(content=part)
                await packets.put(True)
                await advance.get()

    runtime.llm = SlowModel()
    did, key, path = await create_job(client, cards=3)
    async with asyncio.timeout(5):
        try:
            await packets.get()
            assert "sections" not in await runtime.store.get_json(key)
            stream = runtime.store.watch_json(key)
            await anext(stream)
            for expected in (["第一张。"], ["第一张。", "第二张。"], ["第一张。", "第二张。", "第三张。", "你先想一想。"]):
                advance.put_nowait(True)
                await packets.get()
                state = await anext(stream)
                while state["revision"] < len(expected):
                    state = await anext(stream)
                assert state["sections"] == expected
                assert state["status"] == "pending" and "partial" not in state
            await stream.aclose()
            advance.put_nowait(True)
            await packets.get()
            subscribed = asyncio.Event()
            watch = runtime.store.watch_json

            def watch_job(job_key):
                subscribed.set()
                return watch(job_key)

            monkeypatch.setattr(runtime.store, "watch_json", watch_job)
            response = asyncio.create_task(client.get(path))
            await subscribed.wait()
        finally:
            for _ in range(5):
                advance.put_nowait(True)
        events = [json.loads(line[6:]) for line in (await response).text.splitlines() if line.startswith("data: ")]
    assert events[0]["sections"] == expected
    assert events[-1]["status"] == "done"
    assert events[-1]["result"]["content"].endswith("先做一件事。")
    async with runtime.session_factory() as db:
        saved = await db.scalar(select(Reading).where(Reading.draw_id == did))
        assert saved.content == events[-1]["result"]["content"]


@pytest.mark.parametrize("valid_retry", [False, True])
async def test_rewrite_stays_private_and_failed_validation_never_persists(client, runtime, monkeypatch, valid_retry):
    schedule = Mock()
    monkeypatch.setattr(readings, "_schedule", schedule)
    snapshots = []
    publish = runtime.store.publish_json

    async def spy(key, value, ttl):
        if value["status"] == "pending":
            snapshots.append(value)
        await publish(key, value, ttl)

    monkeypatch.setattr(runtime.store, "publish_json", spy)

    class Model:
        calls = 0

        async def astream(self, messages, config=None):
            self.calls += 1
            if self.calls == 1:
                yield AIMessage(content="## 解牌\n### 01\n先看看。\n## 整体\n示例牌有问题。\n## 建议与反思\n- 小事")
            else:
                yield AIMessage(content="## 解牌\n### 01\n再想想。\n## 整体\n")
                yield AIMessage(content=("第一张。" if valid_retry else "你很焦虑。") + "\n## 建议与反思\n- 小事")

    runtime.llm = Model()
    did, _, path = await create_job(client)
    response = await asyncio.wait_for(client.get(path), 4)
    last = [json.loads(line[6:]) for line in response.text.splitlines() if line.startswith("data: ")][-1]
    assert runtime.llm.calls == 2
    assert [s["sections"] for s in snapshots] == [["先看看。"]]
    if valid_retry:
        assert last["status"] == "done"
        assert "再想想。" in last["result"]["content"]
        schedule.assert_called_once()
    else:
        assert last["status"] == "error" and last["code"] == 422 and "任务失败" in last["detail"]
        assert "result" not in last
        schedule.assert_not_called()
    async with runtime.session_factory() as db:
        assert await db.scalar(select(func.count()).select_from(Reading).where(Reading.draw_id == did)) == int(valid_retry)


async def test_followup_rejected_twice_returns_a_task_failure_and_no_turn(client, runtime, monkeypatch):
    schedule = Mock()
    monkeypatch.setattr(readings, "_schedule", schedule)

    class InvalidFollow:
        calls = 0

        async def astream(self, messages, config=None):
            self.calls += 1
            yield AIMessage(content="你可以看看「愚人」。")

    runtime.llm = InvalidFollow()
    session = (await client.post("/sessions")).json()["id"]
    job = await client.post("/client-jobs", json={
        "operation": "followup", "resource_id": session, "payload": {"question": "再说说"},
    })
    response = await asyncio.wait_for(client.get("/client-jobs/" + job.json()["job_id"] + "/events"), 4)
    last = [json.loads(line[6:]) for line in response.text.splitlines() if line.startswith("data: ")][-1]
    assert runtime.llm.calls == 2
    assert last["status"] == "error" and last["code"] == 422 and "任务失败" in last["detail"]
    schedule.assert_not_called()
    async with runtime.session_factory() as db:
        assert await db.scalar(select(func.count()).select_from(Reading)) == 0


async def test_manual_job_saves_once_after_subscriber_leaves_before_draw_creation(client, runtime, monkeypatch):
    from app.api import client_jobs, draws

    monkeypatch.setattr(readings, "_schedule", Mock())
    entered, release, finished = asyncio.Event(), asyncio.Event(), asyncio.Event()
    create = draws.create_manual_draw
    finish = runtime.store.finish_job

    async def delayed_create(*args, **kwargs):
        entered.set()
        await release.wait()
        return await create(*args, **kwargs)

    async def on_finish(*args):
        await finish(*args)
        finished.set()

    monkeypatch.setattr(draws, "create_manual_draw", delayed_create)
    monkeypatch.setattr(runtime.store, "finish_job", on_finish)
    body = {
        "operation": "manual_reading", "staged": True, "request_id": "leave-before-draw",
        "payload": {"question": "今天注意什么", "spread_id": "single_card",
                    "cards": [{"position": "card", "card_id": "the_star", "orientation": "reversed"}]},
    }
    async with asyncio.timeout(5):
        try:
            response = await client.post("/client-jobs", json=body)
            assert response.status_code == 202
            jid = response.json()["job_id"]
            await entered.wait()
            uid = read_user_id(client.headers["Authorization"].split()[1])
            key = f"client-job:{uid}:{jid}"
            stream = client_jobs._events(runtime.store, key, await runtime.store.get_json(key))
            assert json.loads((await anext(stream))["data"])["status"] == "pending"
            await stream.aclose()
            assert (await client.post("/client-jobs", json=body)).json() == response.json()
        finally:
            release.set()
        await finished.wait()
    state = await runtime.store.get_json(key)
    assert state["status"] == "done", state
    result = state["result"]
    rows = (await client.get("/history/draws")).json()["draws"]
    assert len(rows) == 1 and rows[0]["method"] == "manual"
    assert rows[0]["id"] == result["draw_id"] and rows[0]["session_id"] == result["session_id"]
    assert rows[0]["cards"][0]["orientation"] == "reversed"
    detail = (await client.get(f"/history/draws/{rows[0]['id']}")).json()
    assert detail["reading"] == {"id": result["reading_id"], "content": result["content"]}
    assert runtime.llm.calls == 1


@pytest.mark.parametrize("manual", [False, True])
async def test_history_resumes_only_this_draw_and_saved_result_wins(client, runtime, monkeypatch, manual):
    monkeypatch.setattr(readings, "_schedule", Mock())
    entered, release = asyncio.Event(), asyncio.Event()
    committed, finish = asyncio.Event(), asyncio.Event()
    finish_job = runtime.store.finish_job

    async def pause_after_commit(*args):
        committed.set()
        await finish.wait()
        await finish_job(*args)

    monkeypatch.setattr(runtime.store, "finish_job", pause_after_commit)

    class PausedModel:
        calls = 0

        async def astream(self, messages, config=None):
            self.calls += 1
            entered.set()
            await release.wait()
            yield AIMessage(content="## 解牌\n### 01\n单张。\n## 整体\n整体。\n## 建议与反思\n- 想一想。")

    runtime.llm = PausedModel()
    payload = {"question": "今天注意什么", "spread_id": "single_card",
               "cards": [{"position": "card", "card_id": "the_star", "orientation": "upright"}]}
    unrelated = (await client.post("/draws/manual", json=payload)).json()["draw_id"]
    other = (await client.post("/auth/guest", json={})).json()["access_token"]
    async with asyncio.timeout(5):
        try:
            if manual:
                job = await client.post("/client-jobs", json={
                    "operation": "manual_reading", "payload": payload, "staged": True,
                })
                jid = job.json()["job_id"]
                await entered.wait()
                rows = (await client.get("/history/draws")).json()["draws"]
                did, = [row["id"] for row in rows if row["id"] != unrelated]
            else:
                did, key, _ = await create_job(client)
                jid = key.split(":")[-1]
                await entered.wait()

            path = f"/history/draws/{did}"
            pending = (await client.get(path)).json()
            assert pending["job_id"] == jid and pending["reading"] is None
            assert (await client.get(f"/history/draws/{unrelated}")).json()["job_id"] is None
            assert (await client.get(path, headers={"Authorization": "Bearer " + other})).status_code == 404
            release.set()
            await committed.wait()
            saved = (await client.get(path)).json()
            assert saved["reading"]["content"].startswith("## 解牌") and saved["job_id"] is None
        finally:
            release.set()
            finish.set()
        replay = await client.get(f"/client-jobs/{jid}/events")
    final = [json.loads(line[6:]) for line in replay.text.splitlines() if line.startswith("data: ")][-1]
    assert final["result"]["reading_id"] == saved["reading"]["id"]
    assert runtime.llm.calls == 1
