from typing import Literal, TypedDict

from pydantic import BaseModel, Field

MAX_CLARIFY = 1
MIN_SCORE = 0.35
MARGIN = 0.05


class Intent(BaseModel):
    topic: Literal["love", "career", "study", "money", "relationship", "self", "daily", "other"] = "other"
    question_type: Literal["trend", "choice", "analysis", "relation", "review", "guidance"] = "guidance"
    time_horizon: str | None = None
    options: list[str] = Field(default_factory=list)
    needs_clarification: bool = False
    clarification_question: str | None = None
    short_question: str = ""


class RerankItem(BaseModel):
    spread_id: str
    reason: str


class RerankResult(BaseModel):
    items: list[RerankItem] = Field(default_factory=list)


class SpreadChoice(BaseModel):
    items: list[RerankItem] = Field(default_factory=list)


class RecommendState(TypedDict, total=False):
    user_id: str
    question: str
    clarifications: list[str]
    clarify_count: int
    risk: Literal["ok", "crisis"]
    answer: str
    intent: dict
    candidates: list[dict]
    recommendations: list[dict]
    focus: str
