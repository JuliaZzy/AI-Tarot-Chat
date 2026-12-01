import json
from pathlib import Path

from pydantic import BaseModel, Field


class Position(BaseModel):
    id: str
    name_zh: str
    hint: str
    x: int
    y: int
    rotate: int = 0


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

    @property
    def card_count(self) -> int:
        return len(self.positions)

    def position_names(self) -> dict[str, str]:
        return {item.id: item.name_zh for item in self.positions}

    def public(self) -> dict:
        data = self.model_dump()
        data["card_count"] = self.card_count
        return data


def _spreads_path() -> Path:
    here = Path(__file__).resolve()
    for parent in here.parents:
        candidate = parent / "data" / "spreads.json"
        if candidate.exists():
            return candidate
    raise FileNotFoundError("找不到 data/spreads.json")


def load_spreads() -> dict[str, Spread]:
    raw = json.loads(_spreads_path().read_text(encoding="utf-8"))
    spreads: dict[str, Spread] = {}
    for item in raw:
        spread = Spread(**item)
        ids = [position.id for position in spread.positions]
        if len(ids) != len(set(ids)):
            raise RuntimeError(f"{spread.id} 位置 id 重复")
        if spread.id in spreads:
            raise RuntimeError(f"牌阵 id 重复：{spread.id}")
        spreads[spread.id] = spread
    return spreads


SPREADS = load_spreads()
