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


def test_focus_keeps_the_model_line_and_falls_back_to_the_question():
    kept = finalize(
        {
            "recommendations": [{"spread_id": "single_card", "reason": "看今天"}],
            "focus": "今天我最该注意的事",
            "question": "今天怎么样",
        }
    )
    assert kept["focus"] == "今天我最该注意的事"
    fallen = focus_line({"focus": "", "question": "未来三个月我的事业与副业发展会如何？"})
    assert fallen.startswith("未来三个月")
    assert len(fallen) <= 33
