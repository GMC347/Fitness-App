"""
routes/progress.py — bodyweight tracking endpoints
===================================================
POST /progress/weight              Log a bodyweight entry
GET  /progress/weight?user_id=     Fetch all weight entries for a user, ordered by date
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import WeightEntry

router = APIRouter()


class WeightEntryCreate(BaseModel):
    user_id: int
    date: str
    weight_lbs: float


@router.post("/weight")
def log_weight(payload: WeightEntryCreate, db: Session = Depends(get_db)):
    entry = WeightEntry(
        user_id=payload.user_id,
        date=payload.date,
        weight_lbs=payload.weight_lbs,
        created_at=datetime.now(timezone.utc).isoformat(),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.get("/weight")
def get_weight_history(user_id: int, db: Session = Depends(get_db)):
    return (
        db.query(WeightEntry)
        .filter(WeightEntry.user_id == user_id)
        .order_by(WeightEntry.date.asc())
        .all()
    )
