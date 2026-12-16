import json
import re
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field

ASK_ZONE = timezone(timedelta(hours=8))

_FACETS = {"love", "career", "money", "self"}


class Position(BaseModel):
    id: str
    name_zh: str
    hint: str
    x: int
    y: int
    rotate: int = 0


class ReadingGroup(BaseModel):
    name: str
    ids: list[str]
    hint: str


class Significator(BaseModel):
    name_zh: str
    hint: str


class ReadingPlan(BaseModel):
    card_style: Literal["full", "compact"] = "full"
    overall_hint: str
    pairs: list[list[str]] = Field(default_factory=list)
    groups: list[ReadingGroup] = Field(default_factory=list)
    caution: str = ""
    card_field: str | None = None
    position_fields: dict[str, str] = Field(default_factory=dict)
    significator: Significator | None = None


class Spread(BaseModel):
    id: str
    name_zh: str
    name_en: str
    description: str
    tags: list[str]
    suitable_for: list[str] = Field(default_factory=list)
    intent_types: list[str] = Field(default_factory=list)
    example_questions: list[str] = Field(default_factory=list)
    topics: list[str] = Field(default_factory=list)
    has_significator: bool = False
    positions: list[Position]
    reading: ReadingPlan

    @property
    def card_count(self) -> int:
        return len(self.positions)

    def position_names(self, anchor: date | None = None) -> dict[str, str]:
        when = anchor or ask_date()
        names = {}
        for item in self.positions:
            name = item.name_zh
            if self.id == "year_ahead" and item.id.startswith("month_"):
                name = month_name(int(item.id.removeprefix("month_")), when)
            names[item.id] = name
        return names

    def public(self, anchor: date | None = None) -> dict:
        data = self.model_dump(exclude={"reading"})
        data["card_count"] = self.card_count
        data["image"] = f"/spreads/images/{spread_image_name(self.name_en)}"
        if self.id == "year_ahead":
            names = self.position_names(anchor)
            for item in data["positions"]:
                item["name_zh"] = names[item["id"]]
        return data


def spread_image_name(name_en: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name_en.lower()).strip("-")
    return f"{slug}.jpg"


def ask_date(moment: datetime | None = None) -> date:
    """提问日。记录按 UTC 存储，牌阵月份按东八区的日历计算。"""
    when = moment or datetime.now(timezone.utc)
    if when.tzinfo is None:
        when = when.replace(tzinfo=timezone.utc)
    return when.astimezone(ASK_ZONE).date()


def month_name(number: int, anchor: date) -> str:
    index = anchor.month - 1 + number - 1
    year = anchor.year + index // 12
    month = index % 12 + 1
    return f"{year}年{month}月"


def _spreads_path() -> Path:
    here = Path(__file__).resolve()
    for parent in here.parents:
        candidate = parent / "data" / "spreads.json"
        if candidate.exists():
            return candidate
    raise FileNotFoundError("找不到 data/spreads.json")


def _check_reading(spread: Spread) -> None:
    ids = [position.id for position in spread.positions]
    if len(ids) != len(set(ids)):
        raise RuntimeError(f"{spread.id} 位置 id 重复")
    known = set(ids)
    plan = spread.reading
    if plan.card_field is not None and plan.card_field not in _FACETS:
        raise RuntimeError(f"{spread.id} 的 card_field 不合法")
    for position_id, field in plan.position_fields.items():
        if position_id not in known or field not in _FACETS:
            raise RuntimeError(f"{spread.id} 的 position_fields 不合法")
    for pair in plan.pairs:
        if len(pair) != 3 or pair[0] not in known or pair[1] not in known:
            raise RuntimeError(f"{spread.id} 的 pairs 不合法")
    for group in plan.groups:
        if not group.ids or any(item not in known for item in group.ids):
            raise RuntimeError(f"{spread.id} 的 groups 不合法")


def load_spreads() -> dict[str, Spread]:
    raw = json.loads(_spreads_path().read_text(encoding="utf-8"))
    spreads: dict[str, Spread] = {}
    for item in raw:
        spread = Spread(**item)
        if spread.id in spreads:
            raise RuntimeError(f"牌阵 id 重复：{spread.id}")
        _check_reading(spread)
        spreads[spread.id] = spread
    return spreads


SPREADS = load_spreads()
