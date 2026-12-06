# Implementation status

Updated 2026-12-06 — offline local-first branch.

## Implemented in this branch
- Local Next.js workspace with PDF upload, document list, question candidates, original crop preview, and source-page gallery.
- FastAPI local document engine bound to loopback.
- Embedded SQLite schema and automatic schema upgrades.
- PDF validation, page rendering, embedded text extraction, optional Tesseract OCR, heuristic question/option detection, and crop generation.
- Editable question review with subject, chapter, question type, answer key, and explicit answer-key verification.
- Searchable reviewed-question library with subject/chapter filters.
- Offline multiple-choice and numerical practice queue.
- Persistent attempts, scoring against manually verified answer keys only, accuracy summary, per-subject/chapter analytics, and an incorrect-answer notebook.
- Windows setup and start scripts; backend integration test and frontend smoke test.
- No hosted database, authentication, Redis, cloud storage, or API-key dependency.

## Not yet implemented
- Robust two-column reading order and cross-page question continuation.
- Manual crop resize, merge/split, and diagram association tools.
- Math-aware OCR and equation normalization.
- Full chapter/topic taxonomy manager and bulk tagging.
- JEE Main/Advanced timed exam simulator with section-specific marking schemes.
- Mistake notebook, revision scheduling, per-topic analytics, and detailed performance charts.
- Local backup/export and restore workflow.
- OCR packaging and language-data installer for a zero-setup Windows experience.

## Verification status
The tests are committed but have not been executed in this authoring environment. Run the setup and test commands in the root README on the target Windows machine before using this with important study material.
