# Architecture

## Runtime boundaries
- **Web application:** Next.js owns UI routes, Supabase Auth session handling, request validation, and orchestration.
- **Document engine:** FastAPI owns PDF inspection, rendering, layout analysis, OCR orchestration, crop generation, and extraction confidence.
- **Worker:** asynchronous document tasks run outside request handlers. Redis transports jobs; PostgreSQL stores durable job state.
- **Data:** Supabase PostgreSQL is the source of truth. Supabase Storage stores private source PDFs and derived assets.

## Data ownership
Every user-owned row carries an owner identifier or is reachable through a parent row. RLS is enabled on all application tables. Server-side code must derive the user from a verified session, never from a caller-supplied user ID.

## Provider adapters
OCR and vision providers will be hidden behind internal interfaces. Core domain logic consumes normalized extraction results and must not depend on a specific vendor.

## Question provenance
Question image crops retain source document, page range, normalized crop coordinates, and image role. Extracted text and AI suggestions are distinct from verified answer keys. A question can reference multiple source documents for cautious duplicate review.

## Deployment
- Next.js: Vercel.
- Auth, PostgreSQL, Storage: Supabase.
- FastAPI API and worker: container host.
- Redis: managed Redis in production; local Redis via Compose.

## Transactions
Creating a processing job and transitioning a document to queued must be atomic in PostgreSQL. Queue messages should contain only a job ID. Workers must claim jobs idempotently and tolerate duplicate delivery.
