# JEE Question Intelligence Platform

A full-stack JEE question-bank and examination platform. The project is being built incrementally; the current repository contains the Milestone 1 foundation, not a completed product.

## Architecture
- `apps/web`: Next.js App Router frontend and server-side application boundary.
- `services/document-engine`: Python FastAPI document-processing service.
- `packages/*`: shared contracts and framework-independent domain logic.
- `supabase/migrations`: versioned PostgreSQL schema and RLS policies.
- Redis is used for asynchronous document-processing jobs.

See [Architecture](docs/ARCHITECTURE.md), [PDF pipeline](docs/PDF-PIPELINE.md), and [Development](docs/DEVELOPMENT.md).

## Requirements
- Node.js 22+
- pnpm 9+
- Python 3.12+
- Docker + Docker Compose
- A Supabase project for hosted auth, PostgreSQL, and Storage

## Quick start
1. Copy `.env.example` to `.env.local` and fill in the required Supabase values.
2. Install JavaScript dependencies with `pnpm install`.
3. Start local infrastructure with `docker compose up -d redis`.
4. Start the web app with `pnpm --filter @jee/web dev`.
5. Set up the Python service using the commands in [Development](docs/DEVELOPMENT.md).

The web app and document service deliberately fail clearly when required external configuration is missing. Never commit real credentials.

## Status
- [x] Monorepo and service boundaries
- [x] FastAPI health endpoint and test
- [x] Initial relational schema, constraints, indexes, and RLS policies
- [x] Local Redis development service
- [ ] Authentication UI and server-side session integration
- [ ] PDF upload and durable job orchestration
- [ ] PDF extraction and human review
- [ ] Question bank, practice, exams, analytics, and revision workflows

## Security
Supabase service-role credentials and OCR/AI provider keys must only be used by trusted server processes. User-owned rows are protected by RLS; storage buckets are private by default.
