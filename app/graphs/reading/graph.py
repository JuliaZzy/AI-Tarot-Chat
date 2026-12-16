from langgraph.graph import END, START, StateGraph

from app.graphs.reading.nodes import build_prompt, generate, load_context, persist
from app.graphs.reading.state import ReadingState
from app.graphs.safety import crisis_reply, route_after_safety, safety_check


def build_reading_graph(checkpointer=None):
    graph = StateGraph(ReadingState)
    graph.add_node("load_context", load_context)
    graph.add_node("safety_check", safety_check)
    graph.add_node("crisis_reply", crisis_reply)
    graph.add_node("build_prompt", build_prompt)
    graph.add_node("generate", generate)
    graph.add_node("persist", persist)

    graph.add_edge(START, "load_context")
    graph.add_edge("load_context", "safety_check")
    graph.add_conditional_edges(
        "safety_check",
        route_after_safety,
        {"ok": "build_prompt", "crisis": "crisis_reply"},
    )
    graph.add_edge("build_prompt", "generate")
    graph.add_edge("generate", "persist")
    graph.add_edge("crisis_reply", "persist")
    graph.add_edge("persist", END)
    return graph.compile(checkpointer=checkpointer)
