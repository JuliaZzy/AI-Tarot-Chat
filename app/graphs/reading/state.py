from typing import Any, Literal, TypedDict


class ReadingState(TypedDict, total=False):
    user_id: str
    session_id: str
    question: str
    draw_id: str | None
    online_pick: dict | None
    draw: dict | None
    prior_draw: dict | None
    follow: bool
    facts: list[dict]
    long_term: list[str]
    session_summaries: list[str]
    history: list[dict]
    risk: Literal["ok", "crisis"]
    messages: list[Any]
    answer: str
    reading_id: str
    latency_ms: int
    tokens_in: int | None
    tokens_out: int | None
    resolved: list[dict]
