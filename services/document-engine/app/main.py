from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.documents import router as documents_router
from app.api.routes.health import router as health_router
from app.storage import initialize_storage

app = FastAPI(
    title="JEE Question Intelligence — Local Engine",
    version="0.2.0",
    description="Offline-only local PDF ingestion and question review service.",
    docs_url="/api/docs",
    redoc_url=None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:3000", "http://localhost:3000"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type"],
)

@app.on_event("startup")
def startup() -> None:
    initialize_storage()

app.include_router(health_router, prefix="/api/v1")
app.include_router(documents_router, prefix="/api/v1")
