from langgraph.graph import END, START, StateGraph

from app.graphs.recommend.nodes import (
    ask_user,
    choose_spreads,
    finalize,
    route_after_intent,
    understand_intent,
)
from app.graphs.recommend.state import RecommendState
from app.graphs.safety import crisis_reply, route_after_safety, safety_check


def build_recommend_graph(checkpointer):
    graph = StateGraph(RecommendState)
    graph.add_node("safety_check", safety_check)
    graph.add_node("crisis_reply", crisis_reply)
    graph.add_node("understand_intent", understand_intent)
    graph.add_node("ask_user", ask_user)
    graph.add_node("choose_spreads", choose_spreads)
    graph.add_node("finalize", finalize)

    graph.add_edge(START, "safety_check")
    graph.add_conditional_edges(
        "safety_check",
        route_after_safety,
        {"ok": "understand_intent", "crisis": "crisis_reply"},
    )
    graph.add_edge("crisis_reply", END)
    graph.add_conditional_edges(
        "understand_intent",
        route_after_intent,
        {"ask_user": "ask_user", "choose": "choose_spreads"},
    )
    graph.add_edge("ask_user", "understand_intent")
    graph.add_edge("choose_spreads", "finalize")
    graph.add_edge("finalize", END)
    return graph.compile(checkpointer=checkpointer)
