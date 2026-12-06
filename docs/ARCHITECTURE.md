# Offline architecture

## Local runtime
- Next.js serves the interface on loopback at 127.0.0.1:3000.
- FastAPI serves local document operations on loopback at 127.0.0.1:8000.
- SQLite is an embedded database file; no database daemon or hosted service exists.
- PyMuPDF handles PDF parsing, page rendering, text extraction, and image crops.
- Source PDFs and generated assets remain under the local data directory.

## No external dependencies at runtime
There is no authentication provider, cloud storage, remote database, Redis, telemetry, AI provider, or API-key configuration. The browser only calls the local document engine.

## Data integrity
The original PDF is retained. Every rendered page and question crop is derived from that source. Extracted text is editable and should be checked against the image. Question candidates are marked for review; the system does not invent answer keys.

## Security boundary
The services bind to loopback rather than all network interfaces. CORS is restricted to the local frontend. The app is designed for one trusted local user and is not a multi-user network server. Do not expose the local engine to a LAN or public internet without adding authentication, authorization, CSRF protection, and a hardened deployment boundary.

## Planned offline extensions
- Better layout analysis and multi-column ordering.
- Local OCR using an installable Tesseract binary and language packs.
- Review queue, question taxonomy, search, practice sessions, marking schemes, analytics, and spaced revision.
- Local backup/export and restore.
