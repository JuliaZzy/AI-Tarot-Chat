$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Push-Location $projectRoot
try {
    if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
        throw 'uv is not installed. Install it, then run this script again.'
    }
    $null = & docker info --format '{{.ServerVersion}}'
    if ($LASTEXITCODE -ne 0) { throw 'Start Docker Desktop and wait until the Linux engine is ready.' }

    if (Test-Path -LiteralPath '.env.home-tunnel.local') {
        & powershell -NoProfile -File (Join-Path $PSScriptRoot 'start-home-tunnel.ps1')
        if ($LASTEXITCODE -ne 0) { throw 'Could not start home databases and tunnel.' }
    } else {
        & docker compose up -d --wait postgres redis
        if ($LASTEXITCODE -ne 0) { throw 'Could not start PostgreSQL and Redis.' }
    }

    & uv sync
    if ($LASTEXITCODE -ne 0) { throw 'uv sync failed.' }

    Write-Host 'API at http://0.0.0.0:8000 . Ctrl+C stops the API; databases keep running.'
    & uv run uvicorn app.main:app --host 0.0.0.0 --port 8000
    if ($LASTEXITCODE -ne 0) { throw 'API server exited with an error.' }
} finally {
    Pop-Location
}
