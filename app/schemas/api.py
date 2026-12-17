import uuid

from pydantic import BaseModel, Field


class WechatLoginIn(BaseModel):
    code: str = Field(min_length=1, max_length=128)


class GuestLoginIn(BaseModel):
    resume_key: str | None = Field(default=None, pattern=r"^[0-9a-f]{64}$")


class DrawIn(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    count: int | None = Field(default=None, ge=1, le=10)
    spread_id: str | None = None
    session_id: uuid.UUID | None = None
    intent: dict | None = None
    shuffle: bool = False


class ShuffleIn(BaseModel):
    token: str = Field(min_length=1, max_length=20000)


class CutIn(BaseModel):
    token: str = Field(min_length=1, max_length=20000)
    position: int | None = Field(default=None, ge=1, le=77)


class PickIn(BaseModel):
    token: str = Field(min_length=1, max_length=20000)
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
