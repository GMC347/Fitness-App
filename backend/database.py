"""
database.py — SQLAlchemy engine + session setup
=================================================
SQLite for now (./fitness.db). Swapping to PostgreSQL later is just a
change to SQLALCHEMY_DATABASE_URL.
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

SQLALCHEMY_DATABASE_URL = "sqlite:///./fitness.db"

# check_same_thread=False is needed only for SQLite, which by default only
# allows one thread to talk to it; FastAPI may use multiple.
engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    """FastAPI dependency — yields a session and ensures it's closed after use."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
