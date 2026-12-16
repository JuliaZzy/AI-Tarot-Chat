def address_reader(text: str) -> str:
    """把解读里的第三人称「用户」改成当面的「您」。本地小模型常会照抄提示里的反例。"""
    if not text or "用户" not in text:
        return text
    return text.replace("该用户", "您").replace("此用户", "您").replace("用户", "您")


def message_text(content) -> str:
    if content is None:
        return ""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = []
        for block in content:
            if isinstance(block, str):
                parts.append(block)
            elif isinstance(block, dict):
                parts.append(str(block.get("text") or ""))
        return "".join(parts)
    return str(content)


def usage_pair(usage) -> tuple[int | None, int | None]:
    if not usage:
        return None, None
    if isinstance(usage, dict):
        return usage.get("input_tokens"), usage.get("output_tokens")
    return getattr(usage, "input_tokens", None), getattr(usage, "output_tokens", None)
