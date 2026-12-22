import re

from langchain_core.messages import AIMessage

from app.graphs.memory.state import ConsolidationResult


class FakeLLM:
    def __init__(self, text: str | None = None, clarify: bool = False, short_question: str | None = None):
        self.text = text
        self.short_question = short_question
        self.clarify = clarify
        self.calls = 0
        self.structured_requests = []

    async def ainvoke(self, messages, config=None, **kwargs):
        self.calls += 1
        return AIMessage(content=self.text or "这是一份测试用的对话摘要，先做一件小事。")

    async def astream(self, messages, config=None, **kwargs):
        self.calls += 1
        if self.text is not None:
            yield AIMessage(content=self.text)
            return
        count = re.search(r"本次牌数：(\d+)", messages[-1].content)
        if not count:
            yield AIMessage(content="你可以先做一件小事。")
            return
        yield AIMessage(content="## 解牌\n")
        for number in range(1, int(count[1]) + 1):
            yield AIMessage(content=f"### {number:02d}\n第 {number} 张的测试牌面。\n")
        yield AIMessage(content="## 整体\n整体看法\n## 建议与反思\n- 先做一件小事")

    def bind(self, **kwargs):
        return self

    def with_structured_output(self, schema):
        parent = self

        class _Bound:
            async def ainvoke(self, messages, config=None, **kwargs):
                parent.calls += 1
                parent.structured_requests.append((schema, messages[-1].content))
                if isinstance(schema, dict) and schema["title"] == "FocusSummary":
                    return {"short_question": parent.short_question}
                if isinstance(schema, dict) and schema["title"] == "SpreadRecommendation":
                    intent = dict(
                        short_question=parent.short_question,
                        topic="relationship" if not parent.clarify else "other",
                        question_type="relation" if not parent.clarify else "guidance",
                        options=[],
                        time_horizon=None,
                        needs_clarification=parent.clarify,
                        clarification_question="你更想看关系、选择，还是接下来的趋势？" if parent.clarify else None,
                    )
                    return {
                        "intent": intent,
                        "items": [{"spread_id": "relationship", "reason": "看这段关系里双方的状态"}],
                    }
                if schema.__name__ == "ConsolidationResult":
                    return ConsolidationResult(
                        summary="这是一段用于测试的会话摘要，包含用户问过的问题和解读里的要点，长度足够入库。",
                        fact_ops=[],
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
