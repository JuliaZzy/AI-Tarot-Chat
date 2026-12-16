$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Push-Location $projectRoot
try {
    if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
        throw 'uv is not installed. Install it, then run this script again.'
    }
    Write-Host 'PostgreSQL, Redis, and the Tailscale tunnel are started with: npm run db'
    & uv sync
    if ($LASTEXITCODE -ne 0) { throw 'uv sync failed.' }

    Write-Host 'API at http://0.0.0.0:8000 . Ctrl+C stops the API; databases keep running.'
    & uv run uvicorn app.main:app --host 0.0.0.0 --port 8000
    if ($LASTEXITCODE -ne 0) { throw 'API server exited with an error.' }
} finally {
    Pop-Location
}
