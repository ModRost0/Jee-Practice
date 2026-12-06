import re
import uuid
from pathlib import Path
from typing import Any

import fitz

from app.storage import db_session

QUESTION_START = re.compile(r"^\s*(?:(?:Q(?:uestion)?\s*)?\d{1,3}\s*[.)]|\(\d{1,3}\))\s*", re.I)
OPTION_LINE = re.compile(r"^\s*\(?([A-D])\)\s*[.)\]:-]?\s*(.+?)\s*$", re.I)

def _candidate_regions(blocks: list[tuple[Any, ...]]) -> list[dict[str, Any]]:
    text_blocks = []
    for block in blocks:
        if len(block) < 5 or not isinstance(block[4], str) or not block[4].strip():
            continue
        text_blocks.append({
            "bbox": fitz.Rect(block[:4]),
            "text": block[4].strip(),
        })
    text_blocks.sort(key=lambda item: (round(item["bbox"].y0 / 8) * 8, item["bbox"].x0))
    if not text_blocks:
        return []

    groups: list[list[dict[str, Any]]] = []
    for block in text_blocks:
        if QUESTION_START.match(block["text"]):
            groups.append([block])
        elif groups:
            groups[-1].append(block)
        else:
            groups.append([block])

    regions = []
    for group in groups:
        rect = fitz.Rect(group[0]["bbox"])
        for block in group[1:]:
            rect |= block["bbox"]
        text = "\n".join(block["text"] for block in group).strip()
        regions.append({"rect": rect, "text": text})
    return regions

def process_pdf(document_id: str, pdf_path: Path) -> dict[str, int]:
    document_dir = pdf_path.parent
    page_dir = document_dir / "pages"
    question_dir = document_dir / "questions"
    page_dir.mkdir(parents=True, exist_ok=True)
    question_dir.mkdir(parents=True, exist_ok=True)

    page_count = 0
    question_count = 0
    with fitz.open(pdf_path) as pdf, connect() as connection:
        page_count = len(pdf)
        for page_index, page in enumerate(pdf):
            page_number = page_index + 1
            page_text = page.get_text("text")
            page_image = page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False)
            page_image_path = page_dir / f"page-{page_number:04d}.png"
            page_image.save(page_image_path)
            connection.execute(
                "INSERT INTO pages(document_id,page_number,extracted_text,image_path) VALUES(?,?,?,?)",
                (document_id, page_number, page_text, str(page_image_path)),
            )

            for region in _candidate_regions(page.get_text("blocks")):
                question_count += 1
                question_id = str(uuid.uuid4())
                rect = region["rect"] + (-8, -8, 8, 8)
                rect &= page.rect
                crop = page.get_pixmap(matrix=fitz.Matrix(2, 2), clip=rect, alpha=False)
                crop_path = question_dir / f"question-{question_count:04d}.png"
                crop.save(crop_path)
                connection.execute(
                    """INSERT INTO questions
                    (id,document_id,page_number,sequence_number,extracted_text,image_path)
                    VALUES(?,?,?,?,?,?)""",
                    (question_id, document_id, page_number, question_count, region["text"], str(crop_path)),
                )
                for match in OPTION_LINE.finditer(region["text"], re.M):
                    connection.execute(
                        "INSERT OR IGNORE INTO options(question_id,option_key,option_text) VALUES(?,?,?)",
                        (question_id, match.group(1).upper(), match.group(2).strip()),
                    )
    return {"pages": page_count, "questions": question_count}
