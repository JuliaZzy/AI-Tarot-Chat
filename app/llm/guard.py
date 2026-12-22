import re

from app.domain.cards import CARDS, display_name
from app.llm.sections import reading_blocks

_EXAMPLE = "示例牌"
_CARE = "[关怀]"
_ALL_NAMES = [display_name(card) for card in CARDS.values()]
RISKY = [
    "害怕",
    "恐惧",
    "潜意识",
    "自我怀疑",
    "安全感",
    "归属感",
    "委屈",
    "无助",
    "孤立无援",
    "焦虑",
    "内耗",
    "自卑",
    "内心深处",
    "下意识",
    "生存",
    "经济压力",
    "收入",
]


def unsupported_terms(output: str, user_text: str) -> list[str]:
    """output 是模型正文。user_text 只含用户自己说过的话，不含牌义资料。"""
    return [word for word in RISKY if word in output and word not in user_text]


def strip_care_marker(text: str) -> str:
    """展示前去掉第一行的关怀标记。标记只给校验用。"""
    body = text.lstrip()
    if not body.startswith(_CARE):
        return text
    rest = body[len(_CARE):]
    if rest.startswith("\r\n"):
        return rest[2:]
    if rest.startswith("\n"):
        return rest[1:]
    return rest.lstrip()


def check_cards(text: str, drawn: list[str], all_names: list[str] | None = None) -> list[str]:
    names = _ALL_NAMES if all_names is None else all_names
    errors = []
    for name in names:
        if name not in drawn and name in text and (
            f"「{name}」" in text or re.search(rf"{re.escape(name)}(?:牌)?[ \t]*[（(]?(?:正位|逆位)", text)
        ):
            errors.append(f"出现了没抽到的牌：{name}")
    if _EXAMPLE in text:
        errors.append("出现了示例牌")
    return errors


def check_output(text: str, n: int, drawn: list[str], all_names: list[str] | None = None) -> list[str]:
    if text.lstrip().startswith(_CARE):
        return []
    errors = check_cards(text, drawn, all_names)
    if len(reading_blocks(text, n, final=True)) != n + 2:
        errors.append(f"依次写完整的「## 解牌」（小节 ### 01 到 ### {n:02d}）、「## 整体」和「## 建议与反思」，各段不能为空")
    return errors


def missing_imagery(text: str, keys: list[str]) -> list[int]:
    """A paraphrase of a picture is a style warning, not a reason to regenerate."""
    bodies = reading_blocks(text, len(keys), final=True)[:len(keys)]
    return [i for i, (body, key) in enumerate(zip(bodies, keys), 1) if key and key not in body]


def check_follow(text: str, drawn: list[str], all_names: list[str] | None = None) -> list[str]:
    """追问没有三个标题。牌名按 prompt 要求用「」括起，所以只查带引号的牌名。"""
    if text.lstrip().startswith(_CARE):
        return []
    names = _ALL_NAMES if all_names is None else all_names
    drawn_set = set(drawn)
    errors = []
    if re.search(r"^#{1,3} ", text, re.M):
        errors.append("追问不应出现标题")
    for name in names:
        if name not in drawn_set and f"「{name}」" in text:
            errors.append(f"出现了没抽到的牌：{name}")
    if _EXAMPLE in text:
        errors.append("出现了示例牌")
    return errors
