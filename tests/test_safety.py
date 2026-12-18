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
    missing = focus_line({"question": long, "intent": {}})
    assert len(missing) == 20
    assert missing == long[:20]
