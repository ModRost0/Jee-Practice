# Development

## Prerequisites
Node.js 22+, pnpm 9+, Python 3.12+, Docker, and a Supabase project.

## JavaScript
```bash
corepack enable
pnpm install
pnpm --filter @jee/web dev
```

## Python service
```bash
cd services/document-engine
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -e '.[dev]'
uvicorn app.main:app --reload --port 8000
pytest
ruff check .
mypy app
```

Health check: `GET http://localhost:8000/api/v1/health`.

## Redis
```bash
docker compose up -d redis
docker compose ps
```

## Supabase
Copy `.env.example` to `.env.local`, configure URL and publishable/anon key, then apply migrations:

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

Never commit environment files or service-role keys.

## Current scope
This initial commit is the foundation. Upload endpoints, durable worker consumers, OCR adapters, auth flows, and end-user workflows are subsequent milestones. No end-to-end PDF processing is claimed yet.
