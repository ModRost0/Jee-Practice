# Implementation status

Updated 2026-12-06.

## Delivered in repository
- Monorepo layout and initial developer documentation.
- Next.js App Router application shell.
- Supabase SSR/browser client factories and protected dashboard middleware.
- Email/password sign-up, sign-in, and sign-out server actions.
- FastAPI document-engine service with health endpoint and test.
- Initial PostgreSQL schema for documents, pages, extraction provenance, questions, options, tests, attempts, bookmarks, notes, and chapter statistics.
- RLS policies and private Storage bucket definitions.
- Local Redis Compose service and initial CI workflow.

## Not yet implemented
- PDF upload UI and API.
- PDF validation/rendering and OCR extraction endpoints.
- Durable job queue consumer, retry policy, and job status events.
- Human question review UI.
- Searchable question bank and filters.
- Practice mode, exam simulator, scoring, and review.
- Analytics, spaced revision, and mistake notebook.
- Production deployment manifests and end-to-end tests.

## Important security and correctness follow-ups
- Add integration tests for RLS and cross-owner relationship constraints before production.
- Ensure document creation and processing-job creation are atomic, and use an outbox or durable queue handoff to avoid lost jobs.
- Add rate limits, upload quotas, malware scanning policy, and stricter PDF resource limits.
- Add signed URL access for private question images.
- Add migration tests against a clean Supabase/Postgres instance.

A green CI run is not yet available from this authoring environment. The workflow is committed so GitHub Actions can execute the checks.
