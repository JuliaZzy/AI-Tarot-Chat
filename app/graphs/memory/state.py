from typing import Literal, TypedDict

from pydantic import BaseModel


class FactOp(BaseModel):
    op: Literal["add", "update", "delete", "noop"]
    id: int | None = None
    category: Literal["basic", "topic", "event", "preference"] | None = None
    content: str | None = None
    valid_until: str | None = None


class ConsolidationResult(BaseModel):
    summary: str
    fact_ops: list[FactOp] = []


class MemoryState(TypedDict, total=False):
    user_id: str
    session_id: str
    force: bool
    claimed: bool
    skip_memory: bool
    empty: bool
    transcript: str
    existing_facts: list[dict]
    summary: str
    fact_ops: list[dict]
    error: str | None
    closed: bool
