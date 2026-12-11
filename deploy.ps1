$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Get-Command podman -ErrorAction SilentlyContinue)) {
    $podmanInstall = Join-Path $env:LOCALAPPDATA 'Programs\Podman'
    if (Test-Path (Join-Path $podmanInstall 'podman.exe')) { $env:PATH = "$podmanInstall;$env:PATH" }
}
python scripts/init_secrets.py
if ($LASTEXITCODE -ne 0) { throw 'Secret initialization failed' }
podman compose up -d --build
if ($LASTEXITCODE -ne 0) { throw 'Compose startup failed' }
