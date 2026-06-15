"""
routes/targets.py — daily targets endpoint
===========================================
GET /targets/today?user_id=  Compute + return today's adjusted targets.

Steps (per DESIGN.md):
    1. Fetch user profile from DB
    2. Check if a workout is logged for today
    3. Call calculate_daily_targets(profile, workout) from engine.py
    4. Store result in the daily_targets table
    5. Return the DailyTargets object as JSON
"""

from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from engine import (
    BiologicalSex,
    Goal,
    IntensityLevel,
    UserProfile,
    WorkoutLog,
    WorkoutType,
    calculate_daily_targets,
)
from models import DailyTargets as DailyTargetsModel
from models import User, Workout

router = APIRouter()


@router.get("/targets/today")
def get_today_targets(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    profile = UserProfile(
        age_years=user.age,
        weight_kg=user.weight_kg,
        height_cm=user.height_cm,
        sex=BiologicalSex(user.sex),
        goal=Goal(user.goal),
        goal_weight_kg=user.goal_weight_kg,
        activity_level=user.activity_level,
    )

    today = date.today().isoformat()
    workout_row = (
        db.query(Workout)
        .filter(Workout.user_id == user_id, Workout.date == today)
        .first()
    )

    workout = None
    if workout_row is not None:
        workout = WorkoutLog(
            workout_type=WorkoutType(workout_row.workout_type),
            intensity=IntensityLevel(workout_row.intensity),
            duration_min=workout_row.duration_min,
            notes=workout_row.notes or "",
        )

    result = calculate_daily_targets(profile, workout)

    record = DailyTargetsModel(
        user_id=user_id,
        date=today,
        kcal=result.kcal,
        protein_g=result.protein_g,
        carbs_g=result.carbs_g,
        fat_g=result.fat_g,
        baseline_kcal=result.baseline_kcal,
        adjustment_kcal=result.adjustment_kcal,
        adjustment_reason=result.adjustment_reason,
        is_training_day=result.is_training_day,
        created_at=datetime.now(timezone.utc).isoformat(),
    )
    db.add(record)
    db.commit()

    return result
