import re
import shutil
import uuid
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Annotated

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
    extracted_text: str | None = Field(default=None, min_length=1, max_length=30000)
    review_status: str | None = Field(default=None, pattern="^(needs_review|reviewed)$")
    subject: str | None = Field(default=None, max_length=80)
    chapter: str | None = Field(default=None, max_length=120)
    topic: str | None = Field(default=None, max_length=120)
    examination: str | None = Field(default=None, pattern="^(jee_main|jee_advanced|other)$")
    year: int | None = Field(default=None, ge=1960, le=2100)
    difficulty: str | None = Field(default=None, pattern="^(easy|medium|hard|unknown)$")
    question_type: str | None = Field(default=None, pattern="^(single_correct|multiple_correct|numerical|integer|matching|comprehension|assertion_reason|matrix)$")
    solution_text: str | None = Field(default=None, max_length=30000)
    answer_key: str | None = Field(default=None, max_length=100)
    answer_verified: bool | None = None


class PracticeAttempt(BaseModel):
    question_id: str
    response: str = Field(min_length=1, max_length=100)
    time_spent_seconds: int = Field(default=0, ge=0, le=86400)


def normalize_answer(value: str, question_type: str) -> str:
    compact = re.sub(r"\s+", "", value).upper()
    if question_type in {"numerical", "integer"}:
        try:
            number = Decimal(compact)
            return "0" if number == 0 else str(number.normalize())
        except InvalidOperation:
            return compact
    if question_type in {"single_correct", "multiple_correct"}:
        compact = re.sub(r"[,;]+", "", compact)
        if compact and re.fullmatch(r"[A-D1-4]+", compact):
            return "".join(sorted(set(compact)))
    return compact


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
async def upload_document(file: Annotated[UploadFile, File()]) -> dict:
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


@router.get("/library/questions")
def search_library(
    query: str = "",
    subject: str = "",
    chapter: str = "",
    limit: int = 100,
) -> list[dict]:
    conditions = ["q.review_status='reviewed'"]
    parameters: list[object] = []
    if query.strip():
        conditions.append("(q.extracted_text LIKE ? OR q.subject LIKE ? OR q.chapter LIKE ?)")
        term = f"%{query.strip()}%"
        parameters.extend([term, term, term])
    if subject.strip():
        conditions.append("q.subject = ?")
        parameters.append(subject.strip())
    if chapter.strip():
        conditions.append("q.chapter = ?")
        parameters.append(chapter.strip())
    parameters.append(max(1, min(limit, 250)))
    sql = f"""
        SELECT q.id, q.extracted_text, q.image_path, q.question_type,
               q.subject, q.chapter, q.topic, q.examination, q.year, q.difficulty,
               (SELECT json_group_array(json_object('key',o.option_key,'text',o.option_text))
                FROM options o WHERE o.question_id=q.id) AS options
        FROM questions q
        WHERE {" AND ".join(conditions)}
        ORDER BY q.rowid DESC
        LIMIT ?
    """
    with db_session() as connection:
        rows = connection.execute(sql, parameters).fetchall()
        return [dict(row) for row in rows]


@router.get("/practice/questions")
def get_practice_questions(
    limit: int = 10,
    subject: str = "",
    chapter: str = "",
) -> list[dict]:
    conditions = ["q.review_status='reviewed'"]
    parameters: list[object] = []
    if subject.strip():
        conditions.append("q.subject = ?")
        parameters.append(subject.strip())
    if chapter.strip():
        conditions.append("q.chapter = ?")
        parameters.append(chapter.strip())
    parameters.append(max(1, min(limit, 50)))
    sql = f"""
        SELECT q.id, q.extracted_text, q.image_path, q.question_type,
               q.subject, q.chapter, q.topic, q.examination, q.year,
               (SELECT json_group_array(json_object('key',o.option_key,'text',o.option_text))
                FROM options o WHERE o.question_id=q.id) AS options
        FROM questions q
        WHERE {" AND ".join(conditions)}
          AND (
            q.question_type IN ('numerical','integer')
            OR EXISTS (SELECT 1 FROM options o WHERE o.question_id=q.id)
          )
        ORDER BY RANDOM()
        LIMIT ?
    """
    with db_session() as connection:
        rows = connection.execute(sql, parameters).fetchall()
        return [dict(row) for row in rows]


@router.post("/practice/attempts")
def record_practice_attempt(attempt: PracticeAttempt) -> dict:
    with db_session() as connection:
        question = connection.execute(
            "SELECT answer_key, answer_verified, question_type FROM questions WHERE id=?",
            (attempt.question_id,),
        ).fetchone()
        if not question:
            raise HTTPException(404, "Question not found.")
        scored = bool(question["answer_verified"] and question["answer_key"])
        is_correct = (
            normalize_answer(attempt.response, question["question_type"]) == normalize_answer(question["answer_key"], question["question_type"])
            if scored else None
        )
        attempt_id = str(uuid.uuid4())
        connection.execute(
            """INSERT INTO attempts
            (id,question_id,response,is_correct,time_spent_seconds)
            VALUES(?,?,?,?,?)""",
            (
                attempt_id,
                attempt.question_id,
                attempt.response,
                int(is_correct) if is_correct is not None else None,
                attempt.time_spent_seconds,
            ),
        )
        return {
            "id": attempt_id,
            "scored": scored,
            "is_correct": is_correct,
            "message": "Answer checked against a verified key." if scored
            else "Attempt saved. This question has no verified answer key yet.",
        }


@router.get("/practice/stats")
def practice_stats() -> dict:
    with db_session() as connection:
        totals = connection.execute(
            """SELECT COUNT(*) AS attempts,
            SUM(CASE WHEN is_correct=1 THEN 1 ELSE 0 END) AS correct,
            SUM(CASE WHEN is_correct=0 THEN 1 ELSE 0 END) AS incorrect,
            SUM(CASE WHEN is_correct IS NULL THEN 1 ELSE 0 END) AS unscored
            FROM attempts"""
        ).fetchone()
        reviewed = connection.execute(
            "SELECT COUNT(*) AS count FROM questions WHERE review_status='reviewed'"
        ).fetchone()["count"]
        scored = (totals["correct"] or 0) + (totals["incorrect"] or 0)
        correct = totals["correct"] or 0
        return {
            "reviewed_questions": reviewed,
            "attempts": totals["attempts"] or 0,
            "correct": correct,
            "incorrect": totals["incorrect"] or 0,
            "unscored": totals["unscored"] or 0,
            "accuracy_percent": round(correct * 100 / scored, 1) if scored else None,
        }


@router.get("/practice/mistakes")
def practice_mistakes(limit: int = 100) -> list[dict]:
    with db_session() as connection:
        rows = connection.execute(
            """SELECT q.id, q.extracted_text, q.image_path, q.subject, q.chapter,
            q.question_type, MAX(a.created_at) AS last_attempted,
            (SELECT json_group_array(json_object('key',o.option_key,'text',o.option_text))
             FROM options o WHERE o.question_id=q.id) AS options
            FROM questions q JOIN attempts a ON a.question_id=q.id
            WHERE a.is_correct=0
            GROUP BY q.id
            ORDER BY last_attempted DESC
            LIMIT ?""",
            (max(1, min(limit, 250)),),
        ).fetchall()
        return [dict(row) for row in rows]


@router.get("/practice/analytics")
def practice_analytics() -> dict:
    with db_session() as connection:
        rows = connection.execute(
            """SELECT COALESCE(q.subject,'Uncategorised') AS subject,
            COALESCE(q.chapter,'Uncategorised') AS chapter,
            COUNT(a.id) AS attempts,
            SUM(CASE WHEN a.is_correct=1 THEN 1 ELSE 0 END) AS correct,
            SUM(CASE WHEN a.is_correct=0 THEN 1 ELSE 0 END) AS incorrect,
            SUM(CASE WHEN a.is_correct IS NULL THEN 1 ELSE 0 END) AS unscored
            FROM attempts a JOIN questions q ON q.id=a.question_id
            GROUP BY q.subject, q.chapter
            ORDER BY q.subject, q.chapter"""
        ).fetchall()
        chapters = []
        for row in rows:
            item = dict(row)
            scored = (item["correct"] or 0) + (item["incorrect"] or 0)
            item["accuracy_percent"] = (
                round((item["correct"] or 0) * 100 / scored, 1) if scored else None
            )
            chapters.append(item)
        return {"chapters": chapters}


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
    values = update.model_dump(exclude_unset=True)
    if not values:
        raise HTTPException(400, "No question fields were supplied.")
    assignments = ", ".join(f"{field}=?" for field in values)
    parameters = [
        int(value) if field == "answer_verified" and value is not None else value
        for field, value in values.items()
    ]
    with db_session() as connection:
        result = connection.execute(
            f"UPDATE questions SET {assignments} WHERE id=?",
            [*parameters, question_id],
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
