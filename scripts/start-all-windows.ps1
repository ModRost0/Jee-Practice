$ErrorActionPreference = "Stop"
$root = Resolve-Path (Join-Path $PSScriptRoot "..")
$engineScript = Join-Path $root "scripts/start-engine-windows.ps1"
$webScript = Join-Path $root "scripts/start-web-windows.ps1"

$engineArgs = '-NoExit -ExecutionPolicy Bypass -File "' + $engineScript + '"'
$webArgs = '-NoExit -ExecutionPolicy Bypass -File "' + $webScript + '"'

Start-Process -FilePath "powershell.exe" -ArgumentList $engineArgs
Start-Process -FilePath "powershell.exe" -ArgumentList $webArgs

Write-Host "Started the local engine and web interface in separate PowerShell windows." -ForegroundColor Green
Write-Host "Open http://127.0.0.1:3000 after the servers finish starting."
