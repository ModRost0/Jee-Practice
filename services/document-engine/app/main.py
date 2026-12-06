from fastapi import FastAPI

from app.api.routes.health import router as health_router

app = FastAPI(
    title="JEE Document Engine",
    version="0.1.0",
    description="Private service for PDF inspection, OCR orchestration, and question extraction.",
)

app.include_router(health_router, prefix="/api/v1")
