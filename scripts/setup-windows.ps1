$ErrorActionPreference = "Stop"
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "Install Node.js 22+ first." }
if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) { corepack enable; pnpm --version }
if (-not (Get-Command py -ErrorAction SilentlyContinue)) { throw "Install Python 3.12 first." }
pnpm install
if ($LASTEXITCODE -ne 0) { throw "pnpm install failed." }
pnpm --filter @jee/web exec next telemetry disable
if (-not (Test-Path "services/document-engine/.venv")) { py -3.12 -m venv services/document-engine/.venv }
& "services/document-engine/.venv/Scripts/python.exe" -m pip install -e "services/document-engine[dev]"
if ($LASTEXITCODE -ne 0) { throw "Python dependency installation failed." }
if (-not (Get-Command tesseract -ErrorAction SilentlyContinue)) {
  Write-Warning "Tesseract is optional. Install it and add it to PATH to OCR scanned PDFs offline."
}
Write-Host "Setup complete. Start the local engine and web app using README.md." -ForegroundColor Green
