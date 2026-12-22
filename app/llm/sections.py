"""The same heading boundaries drive live previews and final validation."""
import re

from app.llm.text import address_reader

_HEADING = re.compile(r"^#{1,6}[^\n]*$", re.M)
_TITLE = re.compile(r"^[ \t]*##[ \t]*(整体|解牌|建议与反思)[ \t]*$", re.M)
_NUMBER = re.compile(r"^[ \t]*###[ \t]*(\d{1,2})[ \t]*$", re.M)


def normalize_answer(text: str, *, follow: bool) -> str:
    text = address_reader(text.replace("\r\n", "\n")).strip()
    if text.startswith("[关怀]"):
        return text
    if follow:
        # Drop accidental Markdown syntax without removing the actual response.
        text = _TITLE.sub("", text)
        return re.sub(r"^#{1,3}[ \t]+", "", text, flags=re.M).strip()
    text = _TITLE.sub(r"## \1", text)
    text = _NUMBER.sub(lambda m: f"### {int(m[1]):02d}", text)
    return text


def reading_blocks(text: str, count: int, *, final: bool) -> list[str]:
    """Return a contiguous prefix of closed blocks. Only EOF closes advice."""
    expected = ["## 解牌", *(f"### {i:02d}" for i in range(1, count + 1)), "## 整体", "## 建议与反思"]
    blocks = []
    previous = None
    for index, match in enumerate(_HEADING.finditer(text)):
        if index >= len(expected) or match[0] != expected[index]:
            return blocks
        if previous is None:
            if match.start() != 0:
                return []
        else:
            body = text[previous.end():match.start()].strip()
            if index == 1:  # The cards heading is immediately followed by 01.
                if body:
                    return blocks
            elif body:
                blocks.append(body)
            else:
                return blocks
        previous = match
    if final and previous and previous[0] == expected[-1]:
        advice = text[previous.end():].strip()
        if advice.strip("-*• \n\t"):
            blocks.append(advice)
    return blocks
