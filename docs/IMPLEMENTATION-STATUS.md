# Implementation status

Updated 2026-12-06 — offline conversion branch.

## Implemented
- Local Next.js workspace with PDF upload, document list, question candidate list, crop preview, and editable extraction text.
- FastAPI local document engine, loopback CORS, health endpoint.
- SQLite schema created automatically on startup.
- Local PDF validation, page rendering, embedded text extraction, candidate region crops, basic A–D option parsing.
- Local question text review and document deletion.
- No hosted database, authentication, Redis, cloud storage, or API keys required.

## Not yet implemented
- OCR for scanned/image-only PDFs.
- Robust multi-column layout and question continuation detection.
- Diagram/table association and advanced math recognition.
- Chapter/topic tagging, answer-key entry, full question search.
- Practice sessions, timed exam mode, scoring, mistake notebook, analytics, spaced revision.
- Export/backup UI and restore tests.

## Verification status
Files have been committed to the offline branch. The application has not been executed in this authoring environment; install dependencies and run the documented checks locally before relying on it.
