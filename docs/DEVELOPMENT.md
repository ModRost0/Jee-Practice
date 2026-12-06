# Local development

See the root README for Windows setup and run commands. The two processes are intentionally bound to 127.0.0.1.

## Python service
```powershell
cd services/document-engine
.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
.venv/Scripts/python.exe -m pytest
.venv/Scripts/python.exe -m ruff check .
```

## Web interface
```powershell
pnpm --filter @jee/web dev
pnpm --filter @jee/web typecheck
pnpm --filter @jee/web build
```

## Local data
The document engine resolves `JEE_DATA_DIR` relative to its current working directory unless an absolute path is supplied. Running it from `services/document-engine` stores data in `services/document-engine/data`.

Do not commit PDFs, page renders, crops, or the SQLite file.
