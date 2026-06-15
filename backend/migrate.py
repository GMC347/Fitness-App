"""
migrate.py — one-off schema migrations for existing SQLite databases
======================================================================
Base.metadata.create_all() only creates missing tables — it doesn't add
columns to tables that already exist. Run this script once after pulling
changes that add new columns to existing models.
"""

from sqlalchemy import text
from sqlalchemy.exc import OperationalError

from database import engine

with engine.connect() as conn:
    for statement in [
        "ALTER TABLE generated_plans ADD COLUMN target_kcal INTEGER",
        "ALTER TABLE generated_plans ADD COLUMN available_days INTEGER",
    ]:
        try:
            conn.execute(text(statement))
            conn.commit()
        except OperationalError:
            pass  # column already exists

print("Migration complete.")
