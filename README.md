# JEE Question Intelligence — Offline Edition

A local-first JEE question-bank workspace. The application runs on your own computer and does not require accounts, cloud services, API keys, hosted databases, Redis, or internet access at runtime.

## What runs locally

- **Web interface:** Next.js on `127.0.0.1:3000`.
- **Document engine:** FastAPI + PyMuPDF on `127.0.0.1:8000`.
- **Persistence:** embedded SQLite database at `services/document-engine/data/jee_local.sqlite3` when launched with the commands below.
- **Files:** original PDFs, page renders, and question crops in `services/document-engine/data/documents/`.

SQLite is an embedded local file, not a database server. No external service is contacted by the application.

## Requirements

Install these once: Node.js 22+, pnpm 9+, and Python 3.12+. Dependency installation may need internet access the first time. After dependencies are installed, normal application use is offline.

## Windows setup

From the repository root in PowerShell, run setup once:

```powershell
.\scripts\setup-windows.ps1
```

This installs the dependencies and disables Next.js telemetry. Dependency installation may require internet access once; the app itself runs locally afterward.

Start both processes in separate PowerShell windows:

```powershell
.\scripts\start-all-windows.ps1
```

Or open two PowerShell terminals from the repository root manually.

Terminal 1 — local document engine:

```powershell
cd services/document-engine
.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Terminal 2 — web interface:

```powershell
pnpm --filter @jee/web dev
```

Open http://127.0.0.1:3000. The local API documentation is at http://127.0.0.1:8000/api/docs.

## PDF processing status

The current local importer:
- checks the PDF signature, file size, page count, and encryption state;
- stores the original PDF locally;
- renders every page to PNG;
- extracts embedded text from each page;
- makes candidate question regions and image crops;
- heuristically detects A–D option lines;
- stores document/question metadata in SQLite;
- allows extracted text, subject, chapter, question type, and manually verified answer keys to be edited locally;
- provides a searchable reviewed-question library;
- provides multiple-choice/numerical practice sessions, a mistake notebook, chapter-level performance summaries, and local attempt/accuracy statistics.

**Known limitations:** the first segmentation pass is heuristic. It does not yet reliably resolve two-column reading order, questions spanning pages, diagram-to-question association, or scanned PDFs that contain no embedded text. OCR is optional and local-only; if Tesseract is unavailable, image-only pages are preserved but will not produce text candidates. It does not generate answer keys. Review every detected crop and never assume the extracted question boundary is correct.

## Practice and answer verification

Only questions marked as reviewed enter the library and practice queue. Practice attempts are saved locally. A response is marked correct or incorrect only when you explicitly enter an answer key and check the box confirming that you verified it against a trusted source. Otherwise, the attempt is saved as unscored; the app never invents answers.

## Data and privacy

All user data is in the local `data/` directory. Back it up by copying that folder while the app is stopped. Deleting a document in the interface deletes its stored PDF, page images, question crops, and related SQLite rows. Do not commit the data directory.

## Tests

```powershell
cd services/document-engine
.venv/Scripts/python.exe -m pytest
.venv/Scripts/python.exe -m ruff check .
```

The GitHub repository stores source code only; the running application does not need GitHub or an internet connection.
