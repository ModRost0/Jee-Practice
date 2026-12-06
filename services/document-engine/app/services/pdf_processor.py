import re
import shutil
import uuid
from io import BytesIO
from pathlib import Path
from typing import Any

import fitz
import pytesseract
from PIL import Image
from pytesseract import Output

from app.storage import db_session

QUESTION_START = re.compile(
    r"^\s*(?:Q(?:uestion)?\s*)?\d{1,3}\s*[.)]\s*",
    re.I,
)
OPTION_LINE = re.compile(r"^\s*\(?([A-D1-4])\)\s*[.)\]:-]?\s*(.+?)\s*$", re.I | re.M)


def _ocr_blocks(page: fitz.Page) -> list[tuple[Any, ...]]:
    if not shutil.which("tesseract"):
        return []
    pixmap = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
    image = Image.open(BytesIO(pixmap.tobytes("png")))
    try:
        data = pytesseract.image_to_data(image, output_type=Output.DICT, config="--psm 3")
    except pytesseract.TesseractError:
        return []
    lines: dict[tuple[int, int, int], list[int]] = {}
    for index, raw_text in enumerate(data["text"]):
        text = str(raw_text).strip()
        try:
            confidence = float(data["conf"][index])
        except (TypeError, ValueError):
            confidence = -1
        if not text or confidence < 20:
            continue
        key = (
            int(data["block_num"][index]),
            int(data["par_num"][index]),
            int(data["line_num"][index]),
        )
        lines.setdefault(key, []).append(index)

    blocks: list[tuple[Any, ...]] = []
    for indices in lines.values():
        text = " ".join(str(data["text"][index]).strip() for index in indices)
        left = min(int(data["left"][index]) for index in indices) / 2
        top = min(int(data["top"][index]) for index in indices) / 2
        right = max(
            int(data["left"][index]) + int(data["width"][index]) for index in indices
        ) / 2
        bottom = max(
            int(data["top"][index]) + int(data["height"][index]) for index in indices
        ) / 2
        blocks.append((left, top, right, bottom, text, 0, 0))
    return blocks


def _candidate_regions(blocks: list[tuple[Any, ...]]) -> list[dict[str, Any]]:
    text_blocks = []
    for block in blocks:
        if len(block) < 5 or not isinstance(block[4], str) or not block[4].strip():
            continue
        text_blocks.append({"bbox": fitz.Rect(block[:4]), "text": block[4].strip()})
    text_blocks.sort(key=lambda item: (round(item["bbox"].y0 / 8) * 8, item["bbox"].x0))

    groups: list[list[dict[str, Any]]] = []
    for block in text_blocks:
        if QUESTION_START.match(block["text"]):
            groups.append([block])
        elif groups:
            groups[-1].append(block)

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

    question_count = 0
    with fitz.open(pdf_path) as pdf:
        page_count = len(pdf)
        with db_session() as connection:
            for page_index, page in enumerate(pdf):
                page_number = page_index + 1
                page_text = page.get_text("text")
                page_image = page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False)
                page_image_path = page_dir / f"page-{page_number:04d}.png"
                page_image.save(page_image_path)

                blocks = page.get_text("blocks")
                if not page_text.strip():
                    blocks = _ocr_blocks(page)
                    page_text = "\n".join(str(block[4]) for block in blocks)

                connection.execute(
                    """INSERT INTO pages
                    (document_id,page_number,extracted_text,image_path)
                    VALUES(?,?,?,?)""",
                    (document_id, page_number, page_text, str(page_image_path)),
                )

                for region in _candidate_regions(blocks):
                    question_count += 1
                    question_id = str(uuid.uuid4())
                    source_rect = region["rect"]
                    rect = fitz.Rect(
                        max(page.rect.x0, source_rect.x0 - 8),
                        max(page.rect.y0, source_rect.y0 - 8),
                        min(page.rect.x1, source_rect.x1 + 8),
                        min(page.rect.y1, source_rect.y1 + 8),
                    )
                    crop = page.get_pixmap(matrix=fitz.Matrix(2, 2), clip=rect, alpha=False)
                    crop_path = question_dir / f"question-{question_count:04d}.png"
                    crop.save(crop_path)
                    connection.execute(
                        """INSERT INTO questions
                        (id,document_id,page_number,sequence_number,extracted_text,image_path)
                        VALUES(?,?,?,?,?,?)""",
                        (
                            question_id,
                            document_id,
                            page_number,
                            question_count,
                            region["text"],
                            str(crop_path),
                        ),
                    )
                    for match in OPTION_LINE.finditer(region["text"]):
                        connection.execute(
                            """INSERT OR IGNORE INTO options
                            (question_id,option_key,option_text) VALUES(?,?,?)""",
                            (question_id, match.group(1).upper(), match.group(2).strip()),
                        )
    return {"pages": page_count, "questions": question_count}
