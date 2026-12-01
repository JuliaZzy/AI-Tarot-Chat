import uuid

from pydantic import BaseModel, Field


class LoginIn(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=4, max_length=128)


class DrawIn(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    count: int | None = Field(default=None, ge=1, le=10)
    spread_id: str | None = None
    session_id: uuid.UUID | None = None
    intent: dict | None = None


class CutIn(BaseModel):
    position: int | None = Field(default=None, ge=1, le=77)


class PickIn(BaseModel):
    numbers: list[int]


class ManualCard(BaseModel):
    position: str
    card_id: str
    orientation: str


class ManualDrawIn(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    spread_id: str
    cards: list[ManualCard]
    session_id: uuid.UUID | None = None
    intent: dict | None = None


class ReadingIn(BaseModel):
    question: str = ""
    draw_id: uuid.UUID | None = None
    stream: bool = True


class ReadingCompatIn(BaseModel):
    draw_id: str


class RecommendIn(BaseModel):
    question: str = Field(min_length=1, max_length=1000)


class ResumeIn(BaseModel):
    answer: str = ""
