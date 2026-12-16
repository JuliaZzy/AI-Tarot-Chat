#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if ! command -v uv >/dev/null 2>&1; then
  echo 'uv is not installed. Install it, then run this script again.' >&2
  exit 1
fi
docker info --format '{{.ServerVersion}}' >/dev/null

docker compose up -d --wait postgres redis

uv sync
echo 'API at http://0.0.0.0:8000 . Ctrl+C stops the API; databases keep running.'
exec uv run uvicorn app.main:app --host 0.0.0.0 --port 8000
