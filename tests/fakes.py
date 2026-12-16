from langchain_core.messages import AIMessage

from app.graphs.memory.state import ConsolidationResult
from app.graphs.recommend.state import Intent, SpreadChoice


class FakeLLM:
    def __init__(self, text: str = "## 解牌\n测试牌面\n## 整体\n整体看法\n## 建议与反思\n先做一件小事", clarify: bool = False):
        self.text = text
        self.clarify = clarify
        self.calls = 0

    async def ainvoke(self, messages, config=None, **kwargs):
        self.calls += 1
        return AIMessage(content=self.text)

    async def astream(self, messages, config=None, **kwargs):
        self.calls += 1
        yield AIMessage(content=self.text)

    def bind(self, **kwargs):
        return self

    def with_structured_output(self, schema):
        parent = self

        class _Bound:
            async def ainvoke(self, messages, config=None, **kwargs):
                parent.calls += 1
                if schema.__name__ == "Intent":
                    return Intent(
                        topic="relationship" if not parent.clarify else "other",
                        question_type="relation" if not parent.clarify else "guidance",
                        needs_clarification=parent.clarify,
                        clarification_question="你更想看关系、选择，还是接下来的趋势？" if parent.clarify else None,
                    )
                if schema.__name__ == "ConsolidationResult":
                    return ConsolidationResult(
                        summary="这是一段用于测试的会话摘要，包含用户问过的问题和解读里的要点，长度足够入库。",
                        fact_ops=[],
                    )
                if schema.__name__ == "SpreadChoice":
                    return SpreadChoice(
                        focus="我想看清这段关系现在的状态",
                        items=[{"spread_id": "relationship", "reason": "看这段关系里双方的状态"}],
                    )
                if schema.__name__ == "RerankResult":
                    return schema(items=[])
                raise AssertionError(schema.__name__)

        return _Bound()


class BrokenLLM(FakeLLM):
    def with_structured_output(self, schema):
        class _Bound:
            async def ainvoke(self, messages, config=None, **kwargs):
                raise RuntimeError("structured failed")

        return _Bound()

    async def ainvoke(self, messages, config=None, **kwargs):
        self.calls += 1
        return AIMessage(content="这不是 JSON")
