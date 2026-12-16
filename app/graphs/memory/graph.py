from langgraph.graph import END, START, StateGraph

from app.graphs.memory.nodes import (
    apply_fact_ops,
    claim,
    close_session,
    load_transcript,
    rollback,
    route_after_claim,
    route_after_load,
    route_after_summary,
    save_episode,
    summarize_and_extract,
)
from app.graphs.memory.state import MemoryState


def build_memory_graph(checkpointer=None):
    graph = StateGraph(MemoryState)
    graph.add_node("claim", claim)
    graph.add_node("load_transcript", load_transcript)
    graph.add_node("summarize_and_extract", summarize_and_extract)
    graph.add_node("apply_fact_ops", apply_fact_ops)
    graph.add_node("save_episode", save_episode)
    graph.add_node("close_session", close_session)
    graph.add_node("rollback", rollback)

    graph.add_edge(START, "claim")
    graph.add_conditional_edges(
        "claim",
        route_after_claim,
        {"end": END, "close": "close_session", "load": "load_transcript"},
    )
    graph.add_conditional_edges(
        "load_transcript",
        route_after_load,
        {"close": "close_session", "summarize": "summarize_and_extract"},
    )
    graph.add_conditional_edges(
        "summarize_and_extract",
        route_after_summary,
        {"rollback": "rollback", "apply": "apply_fact_ops"},
    )
    graph.add_edge("apply_fact_ops", "save_episode")
    graph.add_edge("save_episode", "close_session")
    graph.add_edge("close_session", END)
    graph.add_edge("rollback", END)
    return graph.compile(checkpointer=checkpointer)
