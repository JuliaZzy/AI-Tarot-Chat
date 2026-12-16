"""牌阵目录文本。选择由模型完成，这里不打分，也不按关键词排序。"""

from app.domain.spreads import SPREADS


def catalog_text() -> str:
    lines = []
    for spread in SPREADS.values():
        names = "、".join(position.name_zh for position in spread.positions)
        topics = "、".join(spread.topics) if spread.topics else "未标注"
        lines.append(
            f"- {spread.id}｜{spread.name_zh}｜{spread.card_count}张｜主题：{topics}｜{spread.description}｜位置：{names}"
        )
    return "\n".join(lines)


class SpreadIndex:
    """启动时的占位。推荐不再做向量或关键词检索。"""

    def __init__(self, settings=None) -> None:
        self.settings = settings

    async def prepare(self) -> None:
        return None
