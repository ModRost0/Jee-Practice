$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
$python = Join-Path (Get-Location) "services/document-engine/.venv/Scripts/python.exe"
if (-not (Test-Path $python)) { throw "Run scripts/setup-windows.ps1 first." }
Set-Location "services/document-engine"
& $python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
