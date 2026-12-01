from contextlib import asynccontextmanager
from pathlib import Path

import structlog
from fastapi import FastAPI
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api import auth, cards, draws, history, memory, readings, sessions, spreads
from app.core.bootstrap import build_runtime, shutdown_runtime
from app.core.logging import setup_logging
from app.domain.errors import AppError

ROOT = Path(__file__).resolve().parent.parent
log = structlog.get_logger()


def _database_kind() -> str:
    from app.core.config import get_settings

    url = get_settings().database_url
    scheme = url.split(":", 1)[0]
    if scheme.startswith("sqlite"):
        return "sqlite"
    if "postgres" in scheme:
        return "postgres"
    return scheme


@asynccontextmanager
async def lifespan(app: FastAPI):
    setup_logging()
    runtime = await build_runtime()
    log.info("backend_ready", store=runtime.store.kind, database=_database_kind(), langfuse=runtime.langfuse_on)
    yield
    await shutdown_runtime(runtime)


app = FastAPI(title="塔罗解读", version="0.2.0", lifespan=lifespan)
app.include_router(auth.router)
app.include_router(cards.router)
app.include_router(spreads.router)
app.include_router(sessions.router)
app.include_router(draws.router)
app.include_router(readings.router)
app.include_router(memory.router)
app.include_router(history.router)


@app.exception_handler(AppError)
async def app_error(_request, exc: AppError):
    return JSONResponse({"detail": exc.message}, status_code=exc.status)


@app.get("/healthz")
async def healthz():
    from app.core.runtime import get_runtime

    runtime = get_runtime()
    return {"status": "ok", "store": runtime.store.kind, "database": _database_kind(), "langfuse": runtime.langfuse_on}


@app.get("/")
async def index():
    return FileResponse(ROOT / "app" / "static" / "index.html")


cards_dir = ROOT / "marseille" / "720px"
if cards_dir.is_dir():
    app.mount("/cards", StaticFiles(directory=cards_dir), name="cards")
