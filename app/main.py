import asyncio
from contextlib import asynccontextmanager
from pathlib import Path
from time import monotonic

import structlog
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from redis.exceptions import ConnectionError as RedisConnectionError, TimeoutError as RedisTimeoutError

from app.api import auth, cards, client_jobs, decks, draws, history, memory, readings, sessions, spreads
from app.core.bootstrap import build_runtime, shutdown_runtime
from app.core.config import get_settings
from app.core.logging import setup_logging
from app.core.health import dependency_health
from app.domain.errors import AppError

ROOT = Path(__file__).resolve().parent.parent
log = structlog.get_logger()


async def _pause(seconds: float) -> None:
    await asyncio.sleep(seconds)


def _startup_retryable(exc: BaseException) -> bool:
    if isinstance(exc, (TimeoutError, ConnectionError, OSError)):
        return True
    return type(exc).__name__ in {"OperationalError", "InterfaceError", "DBAPIError", "TimeoutError"}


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
    runtime = None
    task = None
    app.state.startup_status = "starting"

    async def initialize():
        nonlocal runtime
        settings = get_settings()
        deadline = monotonic() + settings.startup_timeout_seconds
        delay = 2.0
        while True:
            remaining = deadline - monotonic()
            try:
                if remaining <= 0:
                    raise TimeoutError("startup deadline")
                # One attempt must finish quickly so a closed database can be retried
                # after the tunnel starts listening.
                async with asyncio.timeout(min(25, remaining)):
                    runtime = await build_runtime()
                app.state.startup_status = "ready"
                log.info("backend_ready", store=runtime.store.kind, database=_database_kind(), langfuse=runtime.langfuse_on)
                return
            except Exception as exc:
                retry = _startup_retryable(exc) and monotonic() < deadline
                if not retry:
                    app.state.startup_status = "failed"
                    # Database exceptions may contain connection credentials.
                    log.error("backend_initialization_failed", error=type(exc).__name__)
                    raise
                log.warning("startup_attempt_failed", error=type(exc).__name__)
                await _pause(min(delay, max(0.0, deadline - monotonic())))
                delay = min(delay * 1.5, 8.0)

    async def warmup():
        try:
            await initialize()
        except Exception:
            # Health endpoints report failure; never serve business traffic.
            pass

    try:
        if get_settings().startup_background:
            task = asyncio.create_task(warmup())
            log.info("backend_initializing", readiness="/healthz", liveness="/livez")
        else:
            await initialize()
        yield
    finally:
        if task is not None:
            if not task.done():
                task.cancel()
            await asyncio.gather(task, return_exceptions=True)
        if runtime is not None:
            await shutdown_runtime(runtime)
        app.state.startup_status = "stopped"


async def readiness_gate(request: Request, call_next):
    status = getattr(request.app.state, "startup_status", "ready")
    if status != "ready" and request.url.path not in {"/healthz", "/livez"}:
        log.warning("request_before_ready", status=status, method=request.method)
        return JSONResponse(
            {"detail": "服务正在初始化，请稍后重试" if status == "starting" else "服务初始化失败，请查看运行日志"},
            status_code=503, headers={"Retry-After": "3"},
        )
    return await call_next(request)


app = FastAPI(title="塔罗解读", version="0.2.0", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.middleware("http")(readiness_gate)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
app.include_router(auth.router)
app.include_router(client_jobs.router)
app.include_router(cards.router)
app.include_router(decks.router)
app.include_router(spreads.router)
app.include_router(sessions.router)
app.include_router(draws.router)
app.include_router(readings.router)
app.include_router(memory.router)
app.include_router(history.router)


@app.exception_handler(AppError)
async def app_error(_request, exc: AppError):
    return JSONResponse({"detail": exc.message}, status_code=exc.status)


@app.exception_handler(RedisConnectionError)
@app.exception_handler(RedisTimeoutError)
async def cache_error(_request, exc):
    log.warning("cache_request_failed", error=type(exc).__name__,
                route=getattr(_request.scope.get("route"), "path", "unknown"))
    return JSONResponse({"detail": "缓存连接暂时不可用，请稍后再试"}, status_code=503, headers={"Retry-After": "3"})


@app.get("/healthz")
async def healthz(request: Request):
    from app.core.runtime import get_runtime

    status = getattr(request.app.state, "startup_status", "ready")
    if status != "ready":
        return JSONResponse({"status": status}, status_code=503, headers={"Retry-After": "3"})
    runtime = get_runtime()
    dependencies = await dependency_health(runtime)
    ready = all(value == "ok" for value in dependencies.values())
    return JSONResponse({"status": "ok" if ready else "degraded", "store": runtime.store.kind,
                         "database": _database_kind(), "langfuse": runtime.langfuse_on,
                         "dependencies": dependencies}, status_code=200 if ready else 503)


@app.get("/livez")
async def livez(request: Request):
    status = getattr(request.app.state, "startup_status", "ready")
    return JSONResponse({"status": status}, status_code=200 if status in {"starting", "ready"} else 503)


music_file = ROOT / "assets" / "music" / "Hypnotic Piano.mp3"


@app.get("/music/hypnotic-piano.mp3")
async def background_music():
    if not music_file.is_file():
        raise HTTPException(404, "没有背景音乐")
    return FileResponse(music_file, media_type="audio/mpeg")


cards_dir = ROOT / "assets" / "card_image" / "marseille" / "480px"
if cards_dir.is_dir():
    app.mount("/cards", StaticFiles(directory=cards_dir), name="cards")

web_dir = ROOT / "clients" / "dist" / "build" / "h5"
if web_dir.is_dir():
    app.mount("/web", StaticFiles(directory=web_dir, html=True), name="web")
