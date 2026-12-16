import asyncio

import structlog

log = structlog.get_logger()
_tasks: set[asyncio.Task] = set()


def spawn(coro) -> asyncio.Task:
    task = asyncio.create_task(coro)
    _tasks.add(task)

    def _done(done: asyncio.Task) -> None:
        _tasks.discard(done)
        if done.cancelled():
            return
        exc = done.exception()
        if exc is not None:
            log.warning("background_task_failed", error=type(exc).__name__)

    task.add_done_callback(_done)
    return task
