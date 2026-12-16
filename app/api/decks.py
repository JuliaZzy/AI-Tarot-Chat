from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from app.domain.decks import card_file, deck_detail, public_decks

router = APIRouter(prefix="/decks", tags=["decks"])


@router.get("")
async def list_decks():
    return {"decks": public_decks()}


@router.get("/{deck_id}")
async def one_deck(deck_id: str):
    detail = deck_detail(deck_id)
    if detail is None:
        raise HTTPException(404, "没有这套牌")
    return detail


@router.get("/{deck_id}/cards/{card_id}")
async def deck_card(deck_id: str, card_id: str):
    path = card_file(deck_id, card_id)
    if path is None:
        raise HTTPException(404, "这套牌里没有这张图")
    return FileResponse(path)
