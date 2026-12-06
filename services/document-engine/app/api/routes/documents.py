import re
import shutil
import uuid
from pathlib import Path

import fitz
from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from app.services.pdf_processor import process_pdf
from app.storage import DOCUMENTS_DIR, db_session

router = APIRouter(prefix="/documents", tags=["local documents"])
MAX_PDF_BYTES = 50 * 1024 * 1024
MAX_PDF_PAGES = 500
SAFE_FILENAME = re.compile(r"[^A-Za-z0-9._ -]+")


class QuestionUpdate(BaseModel):
    extracted_text: str = Field(min_length=1, max_length=30000)
    review_status: str = Field(default="reviewed", pattern="^(needs_review|reviewed)$")


@router.get("")
def list_documents() -> list[dict]:
    with db_session() as connection:
        rows = connection.execute(
            """SELECT d.*, COUNT(DISTINCT p.id) AS processed_pages,
            COUNT(DISTINCT q.id) AS question_count
            FROM documents d LEFT JOIN pages p ON p.document_id=d.id
            LEFT JOIN questions q ON q.document_id=d.id
            GROUP BY d.id ORDER BY d.created_at DESC"""
        ).fetchall()
        return [dict(row) for row in rows]


@router.post("")
async def upload_document(file: UploadFile = File(...)) -> dict:
    if file.content_type not in ("application/pdf", "application/octet-stream"):
        raise HTTPException(415, "Only PDF files are accepted.")
    safe_name = SAFE_FILENAME.sub("_", Path(file.filename or "questions.pdf").name).strip(" .")
    if not safe_name.lower().endswith(".pdf"):
        safe_name += ".pdf"

    document_id = str(uuid.uuid4())
    document_dir = DOCUMENTS_DIR / document_id
    document_dir.mkdir(parents=True, exist_ok=False)
    pdf_path = document_dir / "source.pdf"
    size = 0
    try:
        with pdf_path.open("wb") as output:
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_PDF_BYTES:
                    raise HTTPException(413, "PDF exceeds the 50 MB local upload limit.")
                output.write(chunk)
        if size < 8 or pdf_path.read_bytes()[:5] != b"%PDF-":
            raise HTTPException(400, "The uploaded file is not a valid PDF.")

        try:
            with fitz.open(pdf_path) as pdf:
                page_count = len(pdf)
                if page_count == 0 or page_count > MAX_PDF_PAGES:
                    raise HTTPException(
                        400,
                        f"PDF must contain between 1 and {MAX_PDF_PAGES} pages.",
                    )
                if pdf.is_encrypted:
                    raise HTTPException(400, "Password-protected PDFs are not supported yet.")
        except fitz.FileDataError as error:
            raise HTTPException(
                400,
                "Could not read this PDF. It may be damaged or encrypted.",
            ) from error

        with db_session() as connection:
            connection.execute(
                """INSERT INTO documents
                (id,filename,stored_path,page_count,byte_size,status)
                VALUES(?,?,?,?,?,'processing')""",
                (document_id, safe_name, str(pdf_path), page_count, size),
            )

        result = process_pdf(document_id, pdf_path)
        with db_session() as connection:
            connection.execute(
                "UPDATE documents SET status='ready' WHERE id=?",
                (document_id,),
            )
        return {
            "id": document_id,
            "filename": safe_name,
            "page_count": result["pages"],
            "question_count": result["questions"],
            "status": "ready",
        }
    except HTTPException:
        with db_session() as connection:
            connection.execute("DELETE FROM documents WHERE id=?", (document_id,))
        shutil.rmtree(document_dir, ignore_errors=True)
        raise
    except Exception as error:
        with db_session() as connection:
            connection.execute("DELETE FROM documents WHERE id=?", (document_id,))
        shutil.rmtree(document_dir, ignore_errors=True)
        raise HTTPException(
            500,
            f"Local PDF processing failed: {type(error).__name__}",
        ) from error
    finally:
        await file.close()


@router.get("/{document_id}/questions")
def list_questions(document_id: str) -> list[dict]:
    with db_session() as connection:
        exists = connection.execute(
            "SELECT 1 FROM documents WHERE id=?",
            (document_id,),
        ).fetchone()
        if not exists:
            raise HTTPException(404, "Document not found.")
        rows = connection.execute(
            """SELECT q.*, (
                SELECT json_group_array(json_object('key',o.option_key,'text',o.option_text))
                FROM options o WHERE o.question_id=q.id
            ) AS options
            FROM questions q WHERE q.document_id=? ORDER BY q.sequence_number""",
            (document_id,),
        ).fetchall()
        return [dict(row) for row in rows]


@router.get("/{document_id}/pages")
def list_pages(document_id: str) -> list[dict]:
    with db_session() as connection:
        exists = connection.execute(
            "SELECT 1 FROM documents WHERE id=?",
            (document_id,),
        ).fetchone()
        if not exists:
            raise HTTPException(404, "Document not found.")
        rows = connection.execute(
            "SELECT page_number, extracted_text FROM pages WHERE document_id=? ORDER BY page_number",
            (document_id,),
        ).fetchall()
        return [dict(row) for row in rows]


@router.get("/{document_id}/pages/{page_number}/image")
def page_image(document_id: str, page_number: int) -> FileResponse:
    with db_session() as connection:
        row = connection.execute(
            "SELECT image_path FROM pages WHERE document_id=? AND page_number=?",
            (document_id, page_number),
        ).fetchone()
    if not row:
        raise HTTPException(404, "Page not found.")
    path = Path(row["image_path"]).resolve()
    if not path.is_relative_to(DOCUMENTS_DIR.resolve()) or not path.is_file():
        raise HTTPException(404, "Page image not found.")
    return FileResponse(path, media_type="image/png")


@router.get("/questions/{question_id}/image")
def question_image(question_id: str) -> FileResponse:
    with db_session() as connection:
        row = connection.execute(
            "SELECT image_path FROM questions WHERE id=?",
            (question_id,),
        ).fetchone()
    if not row:
        raise HTTPException(404, "Question not found.")
    path = Path(row["image_path"]).resolve()
    if not path.is_relative_to(DOCUMENTS_DIR.resolve()) or not path.is_file():
        raise HTTPException(404, "Question image not found.")
    return FileResponse(path, media_type="image/png")


@router.patch("/questions/{question_id}")
def update_question(question_id: str, update: QuestionUpdate) -> dict:
    with db_session() as connection:
        result = connection.execute(
            "UPDATE questions SET extracted_text=?,review_status=? WHERE id=?",
            (update.extracted_text, update.review_status, question_id),
        )
        if result.rowcount == 0:
            raise HTTPException(404, "Question not found.")
        row = connection.execute(
            "SELECT * FROM questions WHERE id=?",
            (question_id,),
        ).fetchone()
        return dict(row)


@router.delete("/{document_id}")
def delete_document(document_id: str) -> dict:
    with db_session() as connection:
        row = connection.execute(
            "SELECT stored_path FROM documents WHERE id=?",
            (document_id,),
        ).fetchone()
        if not row:
            raise HTTPException(404, "Document not found.")
        folder = Path(row["stored_path"]).parent
        connection.execute("DELETE FROM documents WHERE id=?", (document_id,))
    shutil.rmtree(folder, ignore_errors=True)
    return {"deleted": True}
