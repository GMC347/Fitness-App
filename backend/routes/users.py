"""
routes/users.py — user profile endpoints
=========================================
POST /users        Create a user profile from onboarding data
GET  /users/{id}   Fetch a profile by id
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from engine import BiologicalSex, Goal, UserProfile, calculate_baseline_tdee
from models import User

router = APIRouter()


class UserCreate(BaseModel):
    sex: str
    age: int
    weight_kg: float
    height_cm: float
    goal: str
    goal_weight_kg: float
    activity_level: int = 2


class UserOut(BaseModel):
    id: int
    sex: str
    age: int
    weight_kg: float
    height_cm: float
    goal: str
    goal_weight_kg: float
    activity_level: int
    baseline_tdee: int
    created_at: str

    class Config:
        from_attributes = True


@router.post("/users", response_model=UserOut)
def create_user(payload: UserCreate, db: Session = Depends(get_db)):
    try:
        profile = UserProfile(
            age_years=payload.age,
            weight_kg=payload.weight_kg,
            height_cm=payload.height_cm,
            sex=BiologicalSex(payload.sex),
            goal=Goal(payload.goal),
            goal_weight_kg=payload.goal_weight_kg,
            activity_level=payload.activity_level,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    user = User(
        sex=payload.sex,
        age=payload.age,
        weight_kg=payload.weight_kg,
        height_cm=payload.height_cm,
        goal=payload.goal,
        goal_weight_kg=payload.goal_weight_kg,
        activity_level=payload.activity_level,
        baseline_tdee=calculate_baseline_tdee(profile),
        created_at=datetime.now(timezone.utc).isoformat(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.get("/users/{user_id}", response_model=UserOut)
def get_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user
