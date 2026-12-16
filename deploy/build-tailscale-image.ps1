$ErrorActionPreference = 'Stop'
$version = '1.106.5'
$projectRoot = Split-Path -Parent $PSScriptRoot
$tarball = Join-Path $env:TEMP "tailscale_${version}_amd64.tgz"
$url = "https://pkgs.tailscale.com/stable/tailscale_${version}_amd64.tgz"

if (-not (Test-Path -LiteralPath $tarball) -or (Get-Item -LiteralPath $tarball).Length -lt 1MB) {
    Write-Host "Downloading Tailscale $version static build"
    & curl.exe -L --retry 5 --retry-all-errors --connect-timeout 20 -o $tarball $url
    if ($LASTEXITCODE -ne 0) { throw "Could not download $url" }
}

$extract = Join-Path $env:TEMP "tailscale-extract-$version"
$context = Join-Path $env:TEMP "tailscale-image-$version"
if (Test-Path -LiteralPath $extract) { Remove-Item -LiteralPath $extract -Recurse -Force }
if (Test-Path -LiteralPath $context) { Remove-Item -LiteralPath $context -Recurse -Force }
New-Item -ItemType Directory -Path $extract | Out-Null
New-Item -ItemType Directory -Path $context | Out-Null
& tar -xzf $tarball -C $extract
if ($LASTEXITCODE -ne 0) { throw 'Could not extract the Tailscale package.' }

$packed = Join-Path $extract "tailscale_${version}_amd64"
Copy-Item -LiteralPath (Join-Path $packed 'tailscale') -Destination (Join-Path $context 'tailscale')
Copy-Item -LiteralPath (Join-Path $packed 'tailscaled') -Destination (Join-Path $context 'tailscaled')
Copy-Item -LiteralPath (Join-Path $projectRoot 'deploy\tailscale\containerboot') -Destination (Join-Path $context 'containerboot')

@'
FROM redis:7-alpine
COPY tailscale tailscaled containerboot /usr/local/bin/
RUN sed -i "s/\r$//" /usr/local/bin/containerboot \
    && chmod 755 /usr/local/bin/tailscale /usr/local/bin/tailscaled /usr/local/bin/containerboot
ENTRYPOINT ["/usr/local/bin/containerboot"]
'@ | Set-Content -LiteralPath (Join-Path $context 'Dockerfile') -Encoding ascii

& docker build -t "tailscale/tailscale:v$version" $context
if ($LASTEXITCODE -ne 0) { throw 'Could not build the local Tailscale image.' }
Write-Host "Built tailscale/tailscale:v$version"
