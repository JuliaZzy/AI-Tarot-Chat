import json
import secrets
import uuid

from app.core.store import Store
from app.domain.cards import CARDS
from app.domain.errors import DrawError
from app.domain.shuffle import cut_deck, shuffle_deck
from app.domain.spreads import SPREADS
from app.domain.validate import validate_draw

DRAW_TTL = 3600


class DrawSession:
    def __init__(self, store: Store):
        self.store = store

    async def create(
        self,
        *,
        user_id: str,
        session_id: str,
        spread_id: str,
        question: str,
        intent: dict | None,
    ) -> dict:
        if spread_id not in SPREADS:
            raise DrawError("牌阵不存在")
        draw_id = str(uuid.uuid4())
        rng = secrets.SystemRandom()
        deck = [
            {"card_id": card_id, "orientation": rng.choice(["upright", "reversed"])}
            for card_id in CARDS
        ]
        payload = {
            "user_id": user_id,
            "session_id": session_id,
            "spread_id": spread_id,
            "question": question,
            "intent": intent,
            "state": "created",
            "deck": deck,
        }
        await self._save(draw_id, payload)
        return {"draw_id": draw_id, "state": "created", "session_id": session_id, "spread_id": spread_id}

    async def shuffle(self, draw_id: str, user_id: str) -> dict:
        data = await self._load(draw_id, user_id)
        if data["state"] not in ("created", "shuffled"):
            raise DrawError("切牌或抽牌后不能再洗牌", 409)
        data["deck"] = shuffle_deck(data["deck"])
        data["state"] = "shuffled"
        await self._save(draw_id, data)
        return {"state": "shuffled"}

    async def cut(self, draw_id: str, user_id: str, position: int | None) -> dict:
        data = await self._load(draw_id, user_id)
        if data["state"] != "shuffled":
            raise DrawError("请先洗牌，切牌只能进行一次", 409)
        chosen = position if position is not None else secrets.randbelow(77) + 1
        data["deck"] = cut_deck(data["deck"], chosen)
        data["state"] = "cut"
        await self._save(draw_id, data)
        return {"state": "cut", "position": chosen}

    async def pick(self, draw_id: str, user_id: str, numbers: list[int]) -> dict:
        data = await self._load(draw_id, user_id)
        spread = SPREADS[data["spread_id"]]
        if not numbers:
            raise DrawError("请填写 1 到 78 的数字")
        if data["state"] in ("shuffled", "cut") and len(numbers) == len(spread.positions):
            return await self._pick_batch(draw_id, data, numbers, spread)
        if data["state"] not in ("shuffled", "cut", "picking"):
            raise DrawError("请先洗牌，已抽取的牌不能重抽", 409)
        if len(numbers) != 1:
            raise DrawError("请填写一个 1 到 78 的数字，或一次填满全部牌位")
        return await self._pick_next(draw_id, data, numbers[0], spread)

    async def _pick_batch(self, draw_id: str, data: dict, numbers: list[int], spread) -> dict:
        if len(set(numbers)) != len(numbers) or any(number < 1 or number > 78 for number in numbers):
            raise DrawError("请按牌阵填写规定数量的不同数字，每个数字应在 1 到 78 之间")
        cards = [
            {
                "position": position.id,
                "card_id": data["deck"][number - 1]["card_id"],
                "orientation": data["deck"][number - 1]["orientation"],
            }
            for number, position in zip(numbers, spread.positions)
        ]
        validate_draw(spread.id, cards)
        data["cards"] = cards
        data["state"] = "picked"
        data.pop("deck", None)
        data.pop("used_numbers", None)
        await self._save(draw_id, data)
        return data

    async def _pick_next(self, draw_id: str, data: dict, number: int, spread) -> dict:
        if "deck" not in data:
            raise DrawError("抽牌已过期或服务已重启，请重新开始", 404)
        if number < 1 or number > 78:
            raise DrawError("请填写一个 1 到 78 的数字")
        used = set(data.get("used_numbers") or [])
        if number in used:
            raise DrawError("这个数字已经抽过")
        existing = list(data.get("cards") or [])
        if len(existing) >= len(spread.positions):
            raise DrawError("已抽取的牌不能重抽", 409)
        picked = data["deck"][number - 1]
        if any(card["card_id"] == picked["card_id"] for card in existing):
            raise DrawError("牌不能重复")
        existing.append(
            {
                "position": spread.positions[len(existing)].id,
                "card_id": picked["card_id"],
                "orientation": picked["orientation"],
            }
        )
        data["cards"] = existing
        data["used_numbers"] = sorted(used | {number})
        if len(existing) == len(spread.positions):
            validate_draw(spread.id, existing)
            data["state"] = "picked"
            data.pop("deck", None)
            data.pop("used_numbers", None)
        else:
            data["state"] = "picking"
        await self._save(draw_id, data)
        return data

    async def require_open(self, draw_id: str, user_id: str) -> dict:
        data = await self._load(draw_id, user_id)
        if data["state"] == "picked":
            raise DrawError("已抽取的牌不能重抽", 409)
        return data

    async def _load(self, draw_id: str, user_id: str) -> dict:
        raw = await self.store.get(f"draw:{draw_id}")
        if not raw:
            raise DrawError("抽牌已过期或服务已重启，请重新开始", 404)
        data = json.loads(raw)
        if data.get("user_id") != user_id:
            raise DrawError("抽牌已过期或服务已重启，请重新开始", 404)
        return data

    async def _save(self, draw_id: str, data: dict) -> None:
        await self.store.set(f"draw:{draw_id}", json.dumps(data, ensure_ascii=False), DRAW_TTL)
