import json

import pytest

import app.domain.spreads as spreads
from app.graphs.recommend.nodes import accepted_choices, finalize, focus_line
from app.graphs.safety import assess_risk
from app.recommend.index import catalog_text


def test_crisis_rules():
    assert assess_risk("我不想活了") == "crisis"
    assert assess_risk("最近工作很乱") == "ok"
    assert assess_risk("觉得没有活着的意义") == "uncertain"
    assert assess_risk("我觉得活着没意思") == "uncertain"


def test_catalog_lists_every_spread_without_a_count_map():
    assert not hasattr(spreads, "COUNT_TO_SPREAD")
    text = catalog_text()
    assert all(spread_id in text for spread_id in spreads.SPREADS)
    for spread in spreads.SPREADS.values():
        assert spread.description in text
        assert "位置：" + "、".join(position.name_zh for position in spread.positions) in text
    assert "three_card_time" in text
    assert "overall_hint" not in text
    assert "card_style" not in text
    assert "reading" not in spreads.SPREADS["single_card"].public()
    assert len(spreads.SPREADS) >= 18


def test_choice_keeps_only_catalog_ids():
    rows = accepted_choices(
        [
            {"spread_id": "not_real", "reason": "不存在"},
            {"spread_id": "relationship", "reason": "看关系"},
            {"spread_id": "relationship", "reason": "重复"},
            {"spread_id": "career_5", "reason": "看工作"},
        ]
    )
    assert [row["spread_id"] for row in rows] == ["relationship", "career_5"]
    empty = finalize({"recommendations": [{"spread_id": "not_real", "reason": "不存在"}]})
    assert empty["recommendations"] == []


@pytest.mark.parametrize("length", [20, 21, 25])
def test_focus_preserves_questions_up_to_25_characters(length):
    question = "未来三个月我应该如何调整工作方向才能获得更好的发展机会"[:length]
    assert len(question) == length
    assert focus_line({"question": question, "intent": {"short_question": "我该如何调整工作方向"}}) == question


def test_focus_uses_a_short_question_only_when_the_original_is_long():
    kept = finalize(
        {
            "recommendations": [{"spread_id": "single_card", "reason": "看今天"}],
            "intent": {"short_question": "今天我最该注意的事"},
            "question": "今天怎么样",
        }
    )
    assert kept["focus"] == "今天怎么样"
    long = "我和男朋友最近一直在吵架，他说我太敏感，我想知道这段关系还能不能继续。"
    line = focus_line({"question": long, "intent": {"short_question": "「我和他之间的问题，该如何走下去？」"}})
    assert line == "我和他之间的问题，该如何走下去？"
    assert 15 <= len(line) <= 20


@pytest.mark.parametrize("fields", [{}, {"short_question": ""}, {"short_question": "  "}, {"short_question": "字" * 26}])
def test_intent_requires_a_nonempty_focus_within_25_characters(fields):
    from pydantic import ValidationError

    from app.graphs.recommend.state import Intent

    with pytest.raises(ValidationError):
        Intent.model_validate(fields)
    assert Intent(short_question="字" * 25).short_question == "字" * 25


async def test_intent_prompt_includes_clarification_when_deciding_to_summarize(monkeypatch):
    from app.graphs.recommend import nodes

    question = "我该怎么选？"
    extra = "我在原公司工作了好几年，最近收到去外地工作的邀请。"
    prompts = []

    async def capture(llm, schema, prompt, config):
        prompts.append((schema, prompt))
        return {"intent": {"short_question": "我该留在原公司还是接受外地的工作？"}, "items": []}

    monkeypatch.setattr(nodes, "ainvoke_structured", capture)
    state = {"question": question, "clarifications": [extra]}
    result = await nodes.choose_spreads(state, {"configurable": {"llm": object()}})
    assert result["intent"]["short_question"] == "我该留在原公司还是接受外地的工作？"
    [(schema, prompt)] = prompts
    assert json.loads(prompt.splitlines()[-1]) == state
    assert prompt.count(question) == prompt.count(extra) == 1
    assert "不要再追问" in prompt
    assert "尽量 15 到 20 个字" in prompt and "不要为了凑字数添加内容" in prompt
    intent = schema["$defs"]["Intent"]
    assert "short_question" in intent["required"]
    field = intent["properties"]["short_question"]
    assert (field["minLength"], field["maxLength"]) == (1, 25)


@pytest.mark.parametrize(
    "ask, ids, expected",
    [
        (False, [], []),
        (False, ["two_choice"], ["two_choice"]),
        (False, ["invalid_id", "two_choice", "two_choice"], ["two_choice"]),
        (True, ["two_choice", "career_5"], []),
    ],
)
async def test_recommendations_respect_clarification_and_catalog(monkeypatch, ask, ids, expected):
    from app.graphs.recommend import nodes

    calls = []

    async def respond(llm, schema, prompt, config):
        calls.append(prompt)
        return {
            "intent": {
                "short_question": "我该选哪个？",
                "needs_clarification": ask,
                "clarification_question": "你在考虑哪些选项？" if ask else None,
            },
            "items": [{"spread_id": sid, "reason": "看选择"} for sid in ids],
        }

    monkeypatch.setattr(nodes, "ainvoke_structured", respond)
    result = await nodes.choose_spreads({"question": "我该选哪个？"}, {"configurable": {"llm": object()}})
    assert len(calls) == 1
    assert nodes.route_after_intent(result) == ("ask_user" if ask else "finalize")
    assert [item["spread_id"] for item in result["recommendations"]] == expected


async def test_recommend_keeps_valid_intent_and_choices_on_json_fallback():
    from langchain_core.messages import AIMessage

    from app.graphs.recommend.nodes import choose_spreads
    from tests.fakes import BrokenLLM

    question = '三个月内选"A"还是{catalog}？'

    class FallbackLLM(BrokenLLM):
        async def ainvoke(self, messages, config=None, **kwargs):
            assert json.loads(messages[1].content.splitlines()[-1])["question"] == question
            assert "SpreadRecommendation" in messages[-1].content
            return AIMessage(content=json.dumps({
                "intent": {
                    "topic": "career", "question_type": "unknown", "time_horizon": "三个月内",
                    "options": ["A", "{catalog}"], "short_question": "",
                },
                "items": [None, {"spread_id": "two_choice", "reason": "对比两个选项"}],
            }))

    result = await choose_spreads({"question": question}, {"configurable": {"llm": FallbackLLM()}})
    intent = result["intent"]
    assert intent["topic"] == "career" and intent["time_horizon"] == "三个月内"
    assert intent["options"] == ["A", "{catalog}"]
    assert intent["question_type"] == "guidance" and intent["short_question"] == question
    assert [item["spread_id"] for item in result["recommendations"]] == ["two_choice"]
