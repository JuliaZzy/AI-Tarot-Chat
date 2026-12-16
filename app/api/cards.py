from fastapi import APIRouter, HTTPException

from app.domain.cards import search_cards
from app.domain.stamp import stamp

router = APIRouter(prefix="/cards", tags=["cards"])


@router.get("/revision")
async def cards_revision():
    return {"revision": stamp(search_cards())}


@router.get("")
async def list_cards(q: str = "", group: str | None = None):
    try:
        cards = search_cards(q, group)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    return {"cards": cards, "total": len(cards)}
