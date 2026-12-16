import re

from app.domain.cards import CARDS, display_name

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


def _card_bodies(text: str) -> list[str]:
    matches = list(re.finditer(r"^### \d{2}\s*$", text, re.M))
    bodies = []
    for index, match in enumerate(matches):
        end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
        chunk = text[match.end() : end]
        bodies.append(re.split(r"^## ", chunk, maxsplit=1, flags=re.M)[0])
    return bodies


def check_output(
    text: str,
    n: int,
    drawn: list[str],
    all_names: list[str] | None = None,
    imagery_keys: list[str] | None = None,
) -> list[str]:
    """drawn / all_names 都用展示名，比如「权杖五」「圣杯王后」「塔」。"""
    if text.lstrip().startswith(_CARE):
        return []
    names = _ALL_NAMES if all_names is None else all_names
    drawn_set = set(drawn)
    errors = []
    if not text.lstrip().startswith("## 解牌"):
        errors.append("第一行必须是「## 解牌」")
    heads = re.findall(r"^### (\d{2})\s*$", text, re.M)
    expected = [f"{i:02d}" for i in range(1, n + 1)]
    if heads != expected:
        errors.append(f"解牌小节应为 01 到 {n:02d}，实际是 {heads}")
    elif imagery_keys:
        for index, (body, key) in enumerate(zip(_card_bodies(text), imagery_keys), start=1):
            if key and key not in body:
                errors.append(f"第 {index:02d} 节必须原样包含画面短语「{key}」")
    for name in names:
        if name not in drawn_set and re.search(rf"{re.escape(name)}(牌)?(正位|逆位)", text):
            errors.append(f"出现了没抽到的牌：{name}")
    if _EXAMPLE in text:
        errors.append("出现了示例牌")
    if "你" in text:
        errors.append("出现了「你」，应统一用「您」")
    return errors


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
    if "你" in text:
        errors.append("出现了「你」，应统一用「您」")
    return errors
