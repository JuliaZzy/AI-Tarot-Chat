"""Isolated UI test server; never calls a paid model or production database."""
import os
import tempfile
from contextlib import asynccontextmanager
from pathlib import Path

os.environ['DATABASE_URL'] = 'sqlite+aiosqlite:///' + (Path(tempfile.gettempdir()) / 'arcana-ui-test.db').as_posix()
os.environ['REDIS_URL'] = ''
os.environ['LANGFUSE_ENABLED'] = 'false'
os.environ['LLM_API_KEY'] = ''

from app.core.bootstrap import build_runtime, shutdown_runtime
from app.main import app
from tests.fakes import FakeLLM


@asynccontextmanager
async def lifespan(_app):
    runtime = await build_runtime()
    runtime.llm = FakeLLM()
    yield
    await shutdown_runtime(runtime)


app.router.lifespan_context = lifespan
