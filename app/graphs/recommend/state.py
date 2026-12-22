from typing import Annotated, Literal, TypedDict

from pydantic import BaseModel, Field, StringConstraints

MAX_CLARIFY = 1
FOCUS_LIMIT = 25
MIN_SCORE = 0.35
MARGIN = 0.05


ShortQuestion = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=FOCUS_LIMIT)]


class FocusSummary(BaseModel):
    short_question: ShortQuestion


class Intent(BaseModel):
    topic: Literal["love", "career", "study", "money", "relationship", "self", "daily", "other"] = "other"
    question_type: Literal["trend", "choice", "analysis", "relation", "review", "guidance"] = "guidance"
    time_horizon: str | None = None
    options: list[str] = Field(default_factory=list)
    needs_clarification: bool = False
    clarification_question: str | None = None
    short_question: ShortQuestion


class RerankItem(BaseModel):
    spread_id: str
    reason: str


class RerankResult(BaseModel):
    items: list[RerankItem] = Field(default_factory=list)


class SpreadRecommendation(BaseModel):
    intent: Intent
    items: list[RerankItem] = Field(max_length=3)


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
