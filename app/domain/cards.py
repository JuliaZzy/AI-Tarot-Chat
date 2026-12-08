import json
import re
from pathlib import Path
from typing import Literal

from pydantic import BaseModel

_MAJOR = [
    ("the_fool", "愚人", "The Fool", "00_Le_Mat", 0),
    ("the_magician", "魔术师", "The Magician", "01_Le_Bateleur", 1),
    ("the_high_priestess", "女祭司", "The High Priestess", "02_La_Papesse", 2),
    ("the_empress", "皇后", "The Empress", "03_L_Imperatrice", 3),
    ("the_emperor", "皇帝", "The Emperor", "04_L_Empereur", 4),
    ("the_hierophant", "教皇", "The Hierophant", "05_Le_Pape", 5),
    ("the_lovers", "恋人", "The Lovers", "06_L_Amoureux", 6),
    ("the_chariot", "战车", "The Chariot", "07_Le_Chariot", 7),
    ("strength", "力量", "Strength", "11_La_Force", 8),
    ("the_hermit", "隐者", "The Hermit", "09_L_Ermite", 9),
    ("wheel_of_fortune", "命运之轮", "Wheel of Fortune", "10_La_Roue_de_Fortune", 10),
    ("justice", "正义", "Justice", "08_La_Justice", 11),
    ("the_hanged_man", "倒吊人", "The Hanged Man", "12_Le_Pendu", 12),
    ("death", "死神", "Death", "13_La_Mort", 13),
    ("temperance", "节制", "Temperance", "14_Temperance", 14),
    ("the_devil", "恶魔", "The Devil", "15_Le_Diable", 15),
    ("the_tower", "塔", "The Tower", "16_La_Maison_Dieu", 16),
    ("the_star", "星星", "The Star", "17_L_Etoile", 17),
    ("the_moon", "月亮", "The Moon", "18_La_Lune", 18),
    ("the_sun", "太阳", "The Sun", "19_Le_Soleil", 19),
    ("judgement", "审判", "Judgement", "20_Le_Jugement", 20),
    ("the_world", "世界", "The World", "21_Le_Monde", 21),
]

_SUITS = [
    ("wands", "权杖", "Wands", "Wands"),
    ("cups", "圣杯", "Cups", "Cups"),
    ("swords", "宝剑", "Swords", "Swords"),
    ("pentacles", "星币", "Pentacles", "Pents"),
]

_RANKS = ["Ace", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Page", "Knight", "Queen", "King"]


class Meaning(BaseModel):
    keywords: list[str]
    meaning: str


class Card(BaseModel):
    id: str
    name_zh: str
    name_en: str
    arcana: Literal["major", "minor"]
    suit: str | None
    number: int
    image: str
    upright: Meaning
    reversed: Meaning


def _keywords(text: str) -> list[str]:
    head = re.split(r"[，。]", text, maxsplit=1)[0].strip()
    return [head] if head else []


def _meaning(raw: dict, name_zh: str, side: str) -> Meaning:
    card = raw[name_zh]
    block = card[side]
    listed = card.get("keywords")
    keywords = listed.get(side) if isinstance(listed, dict) else None
    if isinstance(block, str):
        text = block
    elif isinstance(block, dict):
        if isinstance(block.get("meaning"), str) and block["meaning"].strip():
            text = block["meaning"].strip()
        else:
            parts = [block.get("excess"), block.get("blocked")]
            text = " ".join(part.strip() for part in parts if isinstance(part, str) and part.strip())
    else:
        raise TypeError(f"{name_zh} 的{side}牌义格式不对")
    summary = card.get("summary")
    if side == "upright" and isinstance(summary, str) and summary.strip() and summary.strip() not in text:
        text = f"{summary.strip()} {text}".strip()
    if not isinstance(keywords, list):
        keywords = _keywords(text)
    return Meaning(keywords=[item for item in keywords if isinstance(item, str) and item], meaning=text)


def load_cards() -> dict[str, Card]:
    path = Path(__file__).resolve().parents[1] / "cards.json"
    raw = json.loads(path.read_text(encoding="utf-8"))
    cards: dict[str, Card] = {}
    for card_id, name_zh, name_en, file_name, number in _MAJOR:
        cards[card_id] = Card(
            id=card_id,
            name_zh=name_zh,
            name_en=name_en,
            arcana="major",
            suit=None,
            number=number,
            image=f"/cards/{file_name}.png",
            upright=_meaning(raw, name_zh, "upright"),
            reversed=_meaning(raw, name_zh, "reversed"),
        )
    for suit_id, zh_prefix, en_suit, file_prefix in _SUITS:
        for number, rank in enumerate(_RANKS, start=1):
            name_zh = f"{zh_prefix}{number}"
            card_id = f"{suit_id}_{number:02d}"
            cards[card_id] = Card(
                id=card_id,
                name_zh=name_zh,
                name_en=f"{rank} of {en_suit}",
                arcana="minor",
                suit=suit_id,
                number=number,
                image=f"/cards/{file_prefix}{number:02d}.png",
                upright=_meaning(raw, name_zh, "upright"),
                reversed=_meaning(raw, name_zh, "reversed"),
            )
    if len(cards) != 78:
        raise RuntimeError(f"牌库应为 78 张，实际 {len(cards)}")
    return cards


CARDS = load_cards()

_ROMAN = [
    "0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X",
    "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI",
]
_ROMAN_VALUE = {token: index for index, token in enumerate(_ROMAN)}
_GROUPS = {"major", "wands", "cups", "swords", "pentacles"}
_SUIT_ZH = {"wands": "权杖", "cups": "圣杯", "swords": "宝剑", "pentacles": "星币"}
_SUIT_QUERY = {
    "wands": ["权杖"],
    "cups": ["圣杯"],
    "swords": ["宝剑"],
    "pentacles": ["星币", "钱币", "金币", "五角币"],
}
_RANK_ALIAS = {1: ["王牌", "A"], 11: ["侍从"], 12: ["骑士"], 13: ["王后"], 14: ["国王"]}
_ALIASES = {
    "the_fool": ["愚者"],
    "the_magician": ["魔法师"],
    "the_high_priestess": ["女教皇"],
    "the_empress": ["女皇"],
    "the_hierophant": ["教宗"],
    "the_hermit": ["隐士"],
    "wheel_of_fortune": ["命运轮"],
    "justice": ["公正"],
    "the_hanged_man": ["吊人", "倒吊者"],
    "death": ["死亡"],
    "the_devil": ["魔鬼"],
    "the_tower": ["高塔"],
    "the_star": ["星辰"],
    "judgement": ["裁决", "最后审判"],
}


def card_label(card: Card) -> str:
    if card.arcana == "major" and 0 <= card.number < len(_ROMAN):
        return _ROMAN[card.number]
    return str(card.number)


def search_names(card: Card) -> list[str]:
    names = list(_ALIASES.get(card.id, []))
    if card.suit is None:
        return names
    prefixes = [_SUIT_ZH[card.suit]]
    if card.suit == "pentacles":
        prefixes.extend(["钱币", "金币"])
    for prefix in prefixes:
        if prefix != _SUIT_ZH[card.suit]:
            names.append(f"{prefix}{card.number}")
        for alias in _RANK_ALIAS.get(card.number, []):
            names.append(prefix + alias)
    return names


def public_card(card: Card) -> dict:
    return {
        "id": card.id,
        "name_zh": card.name_zh,
        "name_en": card.name_en,
        "arcana": card.arcana,
        "suit": card.suit,
        "number": card.number,
        "label": card_label(card),
        "image": card.image,
        "aliases": search_names(card),
    }


def _subsequence(query: str, text: str) -> bool:
    index = 0
    for char in text:
        if index < len(query) and char == query[index]:
            index += 1
    return index == len(query)


def _score(card: Card, query: str) -> int:
    if not query:
        return 1
    best = 0
    names = [card.name_zh, *search_names(card)]
    folded = query.lower()
    if query in names or folded == card.name_en.lower():
        best = 100
    for name in names:
        if name.startswith(query):
            best = max(best, 85)
        elif query in name:
            best = max(best, 70)
        elif len(query) >= 2 and _subsequence(query, name):
            best = max(best, 45)
    english = card.name_en.lower()
    if len(folded) >= 2 and folded in english:
        best = max(best, 65)
    elif len(folded) >= 3 and _subsequence(folded, english):
        best = max(best, 40)
    if len(folded) >= 3 and folded in card.id:
        best = max(best, 55)
    if folded.isdigit() and int(folded) == card.number:
        best = max(best, 60 if card.arcana == "major" else 50)
    roman = _ROMAN_VALUE.get(query.upper())
    if roman is not None and card.arcana == "major" and card.number == roman:
        best = max(best, 88)
    if card.suit:
        words = _SUIT_QUERY[card.suit]
        if any(query == word or (len(query) >= 2 and query in word) for word in words):
            best = max(best, 72)
    return best


def search_cards(query: str = "", group: str | None = None) -> list[dict]:
    if group is not None and group not in _GROUPS:
        raise ValueError("牌组不存在")
    needle = query.strip()
    ranked: list[tuple[int, int, Card]] = []
    for index, card in enumerate(CARDS.values()):
        if group == "major" and card.arcana != "major":
            continue
        if group in _SUIT_ZH and card.suit != group:
            continue
        score = _score(card, needle)
        if needle and score <= 0:
            continue
        ranked.append((score, index, card))
    ranked.sort(key=lambda item: (-item[0], item[1]))
    return [public_card(card) for _score_value, _index, card in ranked]
