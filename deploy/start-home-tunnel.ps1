$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Push-Location $projectRoot
try {
    if (-not (Test-Path -LiteralPath '.env')) {
        throw 'Create .env from .env.example, then set HOME_TS_AUTHKEY.'
    }
    $homeKey = Get-Content -LiteralPath '.env' | Where-Object { $_ -match '^\s*HOME_TS_AUTHKEY=\S' }
    if (-not $homeKey) {
        throw 'Set HOME_TS_AUTHKEY in .env, then run this script again.'
    }
    $composeVersion = & docker compose version --short
    if ($LASTEXITCODE -ne 0) { throw 'Docker Compose is unavailable.' }
    if ([version]($composeVersion.Trim().TrimStart('v').Split('-')[0]) -lt [version]'2.24.4') {
        throw 'Update Docker Desktop: Compose >= 2.24.4 is required for safe loopback port overrides.'
    }
    & docker info --format '{{.ServerVersion}}'
    if ($LASTEXITCODE -ne 0) { throw 'Start Docker Desktop and wait until the Linux engine is ready.' }
    $composeArgs = @('--env-file', '.env', '-f', 'docker-compose.yml', '-f', 'deploy/home-tunnel.compose.yml')
    & docker compose @composeArgs config --quiet
    if ($LASTEXITCODE -ne 0) { throw 'Invalid Compose configuration.' }
    & docker image inspect tailscale/tailscale:v1.106.5 --format '{{.Id}}' | Out-Null
    if ($LASTEXITCODE -ne 0) {
        & powershell -NoProfile -File (Join-Path $PSScriptRoot 'build-tailscale-image.ps1')
        if ($LASTEXITCODE -ne 0) { throw 'Could not build the local Tailscale image.' }
    }
    & docker compose @composeArgs up -d postgres redis db-tunnel
    if ($LASTEXITCODE -ne 0) { throw 'Could not start home databases and tunnel.' }
    & docker compose @composeArgs exec db-tunnel tailscale ip -4
    if ($LASTEXITCODE -ne 0) {
        Write-Host 'Connector is still joining. Check its status after a few seconds using the guide.'
    }
} finally {
    Pop-Location
}
