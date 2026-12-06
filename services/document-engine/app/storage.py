import os
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

DATA_DIR = Path(os.environ.get("JEE_DATA_DIR", "./data")).expanduser().resolve()
DOCUMENTS_DIR = DATA_DIR / "documents"
DATABASE_PATH = DATA_DIR / "jee_local.sqlite3"

SCHEMA = """
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  stored_path TEXT NOT NULL,
  page_count INTEGER NOT NULL,
  byte_size INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS pages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  page_number INTEGER NOT NULL,
  extracted_text TEXT NOT NULL DEFAULT '',
  image_path TEXT NOT NULL,
  UNIQUE(document_id, page_number)
);
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  page_number INTEGER NOT NULL,
  sequence_number INTEGER NOT NULL,
  extracted_text TEXT NOT NULL,
  image_path TEXT NOT NULL,
  question_type TEXT NOT NULL DEFAULT 'single_correct',
  review_status TEXT NOT NULL DEFAULT 'needs_review',
  subject TEXT,
  chapter TEXT,
  topic TEXT,
  examination TEXT,
  year INTEGER,
  difficulty TEXT,
  solution_text TEXT,
  answer_key TEXT,
  answer_verified INTEGER NOT NULL DEFAULT 0,
  UNIQUE(document_id, sequence_number)
);
CREATE TABLE IF NOT EXISTS options (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  option_key TEXT NOT NULL,
  option_text TEXT NOT NULL,
  is_correct INTEGER,
  UNIQUE(question_id, option_key)
);
CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  response TEXT NOT NULL,
  is_correct INTEGER,
  time_spent_seconds INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS bookmarks (
  question_id TEXT PRIMARY KEY REFERENCES questions(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS questions_document_idx ON questions(document_id, sequence_number);
CREATE INDEX IF NOT EXISTS questions_review_idx ON questions(review_status, subject, chapter);
CREATE INDEX IF NOT EXISTS attempts_question_idx ON attempts(question_id, created_at DESC);
"""

def connect() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATABASE_PATH, timeout=30)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


@contextmanager
def db_session() -> Iterator[sqlite3.Connection]:
    connection = connect()
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def _ensure_column(
    connection: sqlite3.Connection,
    table: str,
    column: str,
    declaration: str,
) -> None:
    existing = {
        row["name"] for row in connection.execute(f"PRAGMA table_info({table})").fetchall()
    }
    if column not in existing:
        connection.execute(f"ALTER TABLE {table} ADD COLUMN {column} {declaration}")


def initialize_storage() -> None:
    DOCUMENTS_DIR.mkdir(parents=True, exist_ok=True)
    with db_session() as connection:
        connection.execute("PRAGMA journal_mode = WAL")
        connection.executescript(SCHEMA)
        for column, declaration in {
            "subject": "TEXT",
            "chapter": "TEXT",
            "topic": "TEXT",
            "examination": "TEXT",
            "year": "INTEGER",
            "difficulty": "TEXT",
            "solution_text": "TEXT",
            "answer_key": "TEXT",
            "answer_verified": "INTEGER NOT NULL DEFAULT 0",
        }.items():
            _ensure_column(connection, "questions", column, declaration)
        _ensure_column(connection, "options", "is_correct", "INTEGER")
