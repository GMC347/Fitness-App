"""
models.py — SQLAlchemy ORM models
==================================
Mirrors the schema defined in DESIGN.md:
    users, workouts, daily_targets, weekly_schedule
"""

from sqlalchemy import (
    Boolean,
    Column,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)

from database import Base, engine


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, autoincrement=True)
    sex = Column(String, nullable=False)              # "male" or "female"
    age = Column(Integer, nullable=False)
    weight_kg = Column(Float, nullable=False)
    height_cm = Column(Float, nullable=False)
    goal = Column(String, nullable=False)             # "lose", "maintain", "gain"
    goal_weight_kg = Column(Float, nullable=False)
    activity_level = Column(Integer, nullable=False)  # 1-5 scale (see engine.py)
    baseline_tdee = Column(Integer, nullable=False)   # computed on save
    created_at = Column(String, nullable=False)       # ISO timestamp


class Workout(Base):
    __tablename__ = "workouts"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    date = Column(String, nullable=False)             # ISO date string "YYYY-MM-DD"
    workout_type = Column(String, nullable=False)     # see WorkoutType in engine.py
    intensity = Column(String, nullable=False)        # "low", "moderate", "high"
    duration_min = Column(Integer, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(String, nullable=False)       # ISO timestamp


class DailyTargets(Base):
    __tablename__ = "daily_targets"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    date = Column(String, nullable=False)             # ISO date string "YYYY-MM-DD"
    kcal = Column(Integer, nullable=False)            # adjusted total for the day
    protein_g = Column(Integer, nullable=False)
    carbs_g = Column(Integer, nullable=False)
    fat_g = Column(Integer, nullable=False)
    baseline_kcal = Column(Integer, nullable=False)   # rest day TDEE before adjustment
    adjustment_kcal = Column(Integer, nullable=False) # delta added (0 on rest days)
    adjustment_reason = Column(Text, nullable=False)  # shown verbatim in UI
    is_training_day = Column(Boolean, nullable=False)
    created_at = Column(String, nullable=False)       # ISO timestamp


class WeeklySchedule(Base):
    __tablename__ = "weekly_schedule"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    day_of_week = Column(Integer, nullable=False)     # 0=Monday ... 6=Sunday
    workout_type = Column(String, nullable=False)     # default workout for that day
    intensity = Column(String, nullable=False)        # default intensity


class WeightEntry(Base):
    __tablename__ = "weight_entries"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    date = Column(String, nullable=False)             # ISO date string "YYYY-MM-DD"
    weight_lbs = Column(Float, nullable=False)
    created_at = Column(String, nullable=False)       # ISO timestamp


class GeneratedPlan(Base):
    __tablename__ = "generated_plans"
    __table_args__ = (
        UniqueConstraint("user_id", "date", "plan_type", name="uq_generated_plan_user_date_type"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    date = Column(String, nullable=False)             # ISO date string "YYYY-MM-DD"
    plan_type = Column(String, nullable=False)        # "meal" or "lifting"
    plan_data = Column(Text, nullable=False)          # JSON response stored as a string
    target_kcal = Column(Integer, nullable=True)      # calorie target the plan was generated for
    available_days = Column(Integer, nullable=True)  # training days/week the lifting plan was generated for
    created_at = Column(String, nullable=False)       # ISO timestamp


Base.metadata.create_all(engine)
