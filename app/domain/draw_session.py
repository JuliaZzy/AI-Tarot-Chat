import secrets
import uuid

from app.domain.cards import CARDS
from app.domain.deck_token import open_draw, seal
from app.domain.errors import DrawError
from app.domain.shuffle import cut_deck, shuffle_deck
from app.domain.spreads import SPREADS
from app.domain.validate import validate_draw


class DrawSession:
    def create(
        self,
        *,
        user_id: str,
        session_id: str,
        spread_id: str,
        question: str,
        intent: dict | None,
        shuffle: bool = False,
        fresh_session: bool = False,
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
            "fresh_session": fresh_session,
            "session_id": session_id,
            "spread_id": spread_id,
            "question": question,
            "intent": intent,
            "draw_id": draw_id,
            "state": "shuffled" if shuffle else "created",
            "deck": shuffle_deck(deck, rng) if shuffle else deck,
        }
        return {
            "draw_id": draw_id,
            "state": payload["state"],
            "session_id": session_id,
            "spread_id": spread_id,
            "token": seal(payload),
        }

    def shuffle(self, token: str, user_id: str, draw_id: str) -> dict:
        data = open_draw(token, user_id, draw_id)
        if data["state"] not in ("created", "shuffled"):
            raise DrawError("切牌或抽牌后不能再洗牌", 409)
        data["deck"] = shuffle_deck(data["deck"])
        data["state"] = "shuffled"
        return {"state": "shuffled", "token": seal(data)}

    def cut(self, token: str, user_id: str, draw_id: str, position: int | None) -> dict:
        data = open_draw(token, user_id, draw_id)
        if data["state"] != "shuffled":
            raise DrawError("请先洗牌，切牌只能进行一次", 409)
        chosen = position if position is not None else secrets.randbelow(77) + 1
        data["deck"] = cut_deck(data["deck"], chosen)
        data["state"] = "cut"
        result = {"state": "cut", "position": chosen, "token": ""}
        if SPREADS[data["spread_id"]].has_significator:
            top = data["deck"][0]
            data["significator"] = {"card_id": top["card_id"], "orientation": top["orientation"]}
            data["reserved_numbers"] = [1]
            result["significator"] = dict(data["significator"])
        result["token"] = seal(data)
        return result

    def pick(self, token: str, user_id: str, draw_id: str, numbers: list[int]) -> dict:
        data = open_draw(token, user_id, draw_id)
        if data["state"] not in ("shuffled", "cut", "picking"):
            raise DrawError("请先洗牌，已抽取的牌不能重抽", 409)
        if "deck" not in data:
            raise DrawError("抽牌已过期，请重新开始", 404)
        spread = SPREADS[data["spread_id"]]
        existing = list(data.get("cards") or [])
        remain = len(spread.positions) - len(existing)
        if remain <= 0:
            raise DrawError("已抽取的牌不能重抽", 409)
        if not numbers or any(number < 1 or number > 78 for number in numbers):
            raise DrawError("请填写 1 到 78 的数字")
        if len(set(numbers)) != len(numbers):
            raise DrawError("数字不能重复")
        if len(numbers) > remain:
            raise DrawError("填写的数字超过了剩余牌位")
        used = list(data.get("used_numbers") or [])
        if any(number in set(used) for number in numbers):
            raise DrawError("这个数字已经抽过")
        if any(number in set(data.get("reserved_numbers") or []) for number in numbers):
            raise DrawError("第 1 张已在切牌时抽出，作为这次的指示牌")
        for number, position in zip(numbers, spread.positions[len(existing) :]):
            picked = data["deck"][number - 1]
            if any(card["card_id"] == picked["card_id"] for card in existing):
                raise DrawError("牌不能重复")
            existing.append(
                {
                    "position": position.id,
                    "card_id": picked["card_id"],
                    "orientation": picked["orientation"],
                }
            )
        data["cards"] = existing
        data["used_numbers"] = used + list(numbers)
        if len(existing) == len(spread.positions):
            validate_draw(spread.id, existing)
            data["state"] = "picked"
            data.pop("deck", None)
            data.pop("used_numbers", None)
            data["token"] = ""
        else:
            data["state"] = "picking"
            data["token"] = seal(data)
        return data
