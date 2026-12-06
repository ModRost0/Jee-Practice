import json

import fitz
from fastapi.testclient import TestClient

import app.api.routes.documents as document_routes
import app.storage as storage
from app.main import app


def test_pdf_upload_creates_local_question_and_crop(tmp_path, monkeypatch) -> None:
    data_dir = tmp_path / "local-data"
    documents_dir = data_dir / "documents"
    database_path = data_dir / "test.sqlite3"
    monkeypatch.setattr(storage, "DATA_DIR", data_dir)
    monkeypatch.setattr(storage, "DOCUMENTS_DIR", documents_dir)
    monkeypatch.setattr(storage, "DATABASE_PATH", database_path)
    monkeypatch.setattr(document_routes, "DOCUMENTS_DIR", documents_dir)

    pdf = fitz.open()
    page = pdf.new_page(width=595, height=842)
    page.insert_text((60, 80), "1. Find the value of x.")
    page.insert_text((75, 120), "(A) 1")
    page.insert_text((75, 145), "(B) 2")
    page.insert_text((75, 170), "(C) 3")
    page.insert_text((75, 195), "(D) 4")
    payload = pdf.tobytes()
    pdf.close()

    with TestClient(app) as client:
        response = client.post(
            "/api/v1/documents",
            files={"file": ("sample.pdf", payload, "application/pdf")},
        )
        assert response.status_code == 200, response.text
        document = response.json()
        assert document["page_count"] == 1
        assert document["question_count"] == 1

        questions_response = client.get(f"/api/v1/documents/{document['id']}/questions")
        assert questions_response.status_code == 200
        questions = questions_response.json()
        assert len(questions) == 1
        assert "Find the value" in questions[0]["extracted_text"]

        assert len(json.loads(questions[0]["options"])) == 4
        image_response = client.get(f"/api/v1/documents/questions/{questions[0]['id']}/image")
        assert image_response.status_code == 200
        assert image_response.headers["content-type"] == "image/png"

        question_id = questions[0]["id"]
        review_response = client.patch(
            f"/api/v1/documents/questions/{question_id}",
            json={
                "extracted_text": questions[0]["extracted_text"],
                "review_status": "reviewed",
                "subject": "Physics",
                "chapter": "Kinematics",
                "answer_key": "B",
                "answer_verified": True,
            },
        )
        assert review_response.status_code == 200
        library_questions = client.get("/api/v1/documents/library/questions?subject=Physics")
        assert len(library_questions.json()) == 1
        practice_questions = client.get("/api/v1/documents/practice/questions")
        assert len(practice_questions.json()) == 1
        attempt = client.post(
            "/api/v1/documents/practice/attempts",
            json={"question_id": question_id, "response": "B", "time_spent_seconds": 12},
        )
        assert attempt.status_code == 200
        assert attempt.json()["is_correct"] is True
        stats = client.get("/api/v1/documents/practice/stats").json()
        assert stats["attempts"] == 1
        assert stats["accuracy_percent"] == 100.0

        delete_response = client.delete(f"/api/v1/documents/{document['id']}")
        assert delete_response.status_code == 200
        assert client.get(f"/api/v1/documents/{document['id']}/questions").status_code == 404
