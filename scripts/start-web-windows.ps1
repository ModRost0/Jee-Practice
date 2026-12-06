$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
$env:NEXT_TELEMETRY_DISABLED = "1"
pnpm --filter @jee/web dev
