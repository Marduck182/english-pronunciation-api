import sqlite3
import hashlib

DB = "pronunciations.db"


def init_db():
    with sqlite3.connect(DB) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS cache (
                key        TEXT PRIMARY KEY,
                input      TEXT NOT NULL,
                output     TEXT NOT NULL,
                created_at INTEGER DEFAULT (strftime('%s','now'))
            )
        """)


def get_cached(text: str) -> str | None:
    key = hashlib.md5(text.lower().strip().encode()).hexdigest()
    with sqlite3.connect(DB) as conn:
        row = conn.execute("SELECT output FROM cache WHERE key=?", (key,)).fetchone()
    return row[0] if row else None


def save_cache(text: str, output: str):
    key = hashlib.md5(text.lower().strip().encode()).hexdigest()
    with sqlite3.connect(DB) as conn:
        conn.execute(
            "INSERT OR REPLACE INTO cache (key, input, output) VALUES (?,?,?)",
            (key, text, output),
        )
