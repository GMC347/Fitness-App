"""
routes/plans.py — AI-generated plan endpoints
==============================================
POST   /plans/meal        Generate (or return cached) one-day meal plan via Claude
                           that hits the given calorie/macro targets.
POST   /plans/lifting     Generate (or return cached) weekly lifting plan via Claude.
POST   /plans/parse-food  Parse a free-text food description into nutrition data.
DELETE /plans/cache        Clear today's cached plan so it can be regenerated.
"""

import json
import os
from datetime import date, datetime, timezone

from anthropic import Anthropic
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import GeneratedPlan

router = APIRouter()


class MealPlanRequest(BaseModel):
    user_id: int
    kcal: int
    protein_g: int
    carbs_g: int
    fat_g: int
    goal: str


class LiftingPlanRequest(BaseModel):
    user_id: int
    goal: str
    available_days: int
    experience: str


class ParseFoodRequest(BaseModel):
    input: str


class EstimateCaloriesRequest(BaseModel):
    activity_type: str
    duration_min: int
    weight_kg: float = 80


class PostWorkoutSnackRequest(BaseModel):
    user_id: int
    kcal: int
    goal: str


@router.post("/meal")
def generate_meal_plan(payload: MealPlanRequest, db: Session = Depends(get_db)):
    today = date.today().isoformat()

    cached = (
        db.query(GeneratedPlan)
        .filter(
            GeneratedPlan.user_id == payload.user_id,
            GeneratedPlan.date == today,
            GeneratedPlan.plan_type == "meal",
            GeneratedPlan.target_kcal == payload.kcal,
        )
        .first()
    )
    if cached is not None:
        return json.loads(cached.plan_data)

    client = Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))

    prompt = (
        f"Generate a one day meal plan hitting EXACTLY {payload.kcal} total calories "
        f"with {payload.protein_g}g protein, {payload.carbs_g}g carbs, and {payload.fat_g}g fat. "
        f"The user's goal is {payload.goal}. "
        f"Distribute calories across breakfast, lunch, dinner, and one snack. "
        f"Each meal's items must add up to the meal's target calories. "
        f"All four meals combined must total exactly {payload.kcal} calories. "
        f"Return only a JSON array of meal objects with no extra text and no markdown. "
        f"Each meal object must have: meal (string), time (string), targetKcal (integer), "
        f"and items (array of objects each with: name, kcal, protein, carbs, fat as integers). "
        f"Double check that all item kcal values within each meal sum to that meal's targetKcal "
        f"and that all meal targetKcal values sum to {payload.kcal}."
    )

    message = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=2048,
        messages=[{"role": "user", "content": prompt}],
    )

    text = message.content[0].text.strip()

    # Claude sometimes wraps JSON in a markdown code fence despite instructions.
    if text.startswith("```"):
        text = text.split("\n", 1)[1]
        text = text.rsplit("```", 1)[0].strip()

    result = json.loads(text)

    existing = (
        db.query(GeneratedPlan)
        .filter(
            GeneratedPlan.user_id == payload.user_id,
            GeneratedPlan.date == today,
            GeneratedPlan.plan_type == "meal",
        )
        .first()
    )
    if existing is not None:
        existing.plan_data = json.dumps(result)
        existing.target_kcal = payload.kcal
        existing.created_at = datetime.now(timezone.utc).isoformat()
    else:
        db.add(
            GeneratedPlan(
                user_id=payload.user_id,
                date=today,
                plan_type="meal",
                plan_data=json.dumps(result),
                target_kcal=payload.kcal,
                created_at=datetime.now(timezone.utc).isoformat(),
            )
        )
    db.commit()

    return result


@router.post("/lifting")
def generate_lifting_plan(payload: LiftingPlanRequest, db: Session = Depends(get_db)):
    today = date.today().isoformat()

    cached = (
        db.query(GeneratedPlan)
        .filter(
            GeneratedPlan.user_id == payload.user_id,
            GeneratedPlan.date == today,
            GeneratedPlan.plan_type == "lifting",
            GeneratedPlan.available_days == payload.available_days,
        )
        .first()
    )
    if cached is not None:
        return json.loads(cached.plan_data)

    client = Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))

    prompt = (
        f"Generate a weekly lifting plan for someone with goal: {payload.goal}, "
        f"training {payload.available_days} days per week, experience level: "
        f"{payload.experience}. Return only a JSON object where keys are day "
        f"names (Monday through Sunday) and values are objects with: type "
        f"(string), label (string), sub (string), and exercises (array of "
        f"objects with name, sets, and reps). Rest days should have "
        f"type rest and an empty exercises array. No extra text, no markdown."
    )

    message = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=4096,
        messages=[{"role": "user", "content": prompt}],
    )

    text = message.content[0].text.strip()

    # Claude sometimes wraps JSON in a markdown code fence despite instructions.
    if text.startswith("```"):
        text = text.split("\n", 1)[1]
        text = text.rsplit("```", 1)[0].strip()

    result = json.loads(text)

    existing = (
        db.query(GeneratedPlan)
        .filter(
            GeneratedPlan.user_id == payload.user_id,
            GeneratedPlan.date == today,
            GeneratedPlan.plan_type == "lifting",
        )
        .first()
    )
    if existing is not None:
        existing.plan_data = json.dumps(result)
        existing.available_days = payload.available_days
        existing.created_at = datetime.now(timezone.utc).isoformat()
    else:
        db.add(
            GeneratedPlan(
                user_id=payload.user_id,
                date=today,
                plan_type="lifting",
                plan_data=json.dumps(result),
                available_days=payload.available_days,
                created_at=datetime.now(timezone.utc).isoformat(),
            )
        )
    db.commit()

    return result


@router.post("/post-workout-snack")
def add_post_workout_snack(payload: PostWorkoutSnackRequest, db: Session = Depends(get_db)):
    today = date.today().isoformat()

    client = Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))

    prompt = (
        f"Generate a single post-workout snack or meal that provides approximately "
        f"{payload.kcal} calories, to help replace calories burned during a workout. "
        f"The user's goal is {payload.goal}. "
        f"Return only a JSON object (not an array) with no extra text and no markdown. "
        f"The object must have: meal (string, e.g. 'Post-Workout Snack'), time (string), "
        f"targetKcal (integer), and items (array of objects each with: name, kcal, protein, "
        f"carbs, fat as integers). The item kcal values must sum to targetKcal, and "
        f"targetKcal should be close to {payload.kcal}."
    )

    message = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=1024,
        messages=[{"role": "user", "content": prompt}],
    )

    text = message.content[0].text.strip()

    # Claude sometimes wraps JSON in a markdown code fence despite instructions.
    if text.startswith("```"):
        text = text.split("\n", 1)[1]
        text = text.rsplit("```", 1)[0].strip()

    snack = json.loads(text)

    existing = (
        db.query(GeneratedPlan)
        .filter(
            GeneratedPlan.user_id == payload.user_id,
            GeneratedPlan.date == today,
            GeneratedPlan.plan_type == "meal",
        )
        .first()
    )
    if existing is not None:
        plan = json.loads(existing.plan_data)
        plan.append(snack)
        existing.plan_data = json.dumps(plan)
        existing.created_at = datetime.now(timezone.utc).isoformat()
    else:
        plan = [snack]
        db.add(
            GeneratedPlan(
                user_id=payload.user_id,
                date=today,
                plan_type="meal",
                plan_data=json.dumps(plan),
                target_kcal=None,
                created_at=datetime.now(timezone.utc).isoformat(),
            )
        )
    db.commit()

    return plan


@router.post("/parse-food")
def parse_food(payload: ParseFoodRequest):
    client = Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))

    prompt = (
        f"Parse this food description into nutrition data: {payload.input}. "
        f"Return only a JSON object with fields: name (string summarising what "
        f"was logged), kcal (number), protein (number), carbs (number), fat "
        f"(number). Round all numbers to nearest integer. No extra text, no markdown."
    )

    message = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=500,
        messages=[{"role": "user", "content": prompt}],
    )

    text = message.content[0].text.strip()

    # Claude sometimes wraps JSON in a markdown code fence despite instructions.
    if text.startswith("```"):
        text = text.split("\n", 1)[1]
        text = text.rsplit("```", 1)[0].strip()

    return json.loads(text)


@router.post("/estimate-calories")
def estimate_calories(payload: EstimateCaloriesRequest):
    try:
        client = Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))

        prompt = (
            f"Estimate calories burned for a {payload.weight_kg}kg person doing "
            f"{payload.activity_type} for {payload.duration_min} minutes. Return "
            f"only a JSON object with two fields: kcal_burned (integer, your best "
            f"estimate) and basis (one short sentence explaining the estimate, "
            f"e.g. 'Based on MET value of 6.0 for moderate running'). No extra "
            f"text, no markdown."
        )

        message = client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=200,
            messages=[{"role": "user", "content": prompt}],
        )

        text = message.content[0].text.strip()

        # Claude sometimes wraps JSON in a markdown code fence despite instructions.
        if text.startswith("```"):
            text = text.split("\n", 1)[1]
            text = text.rsplit("```", 1)[0].strip()

        return json.loads(text)
    except Exception:
        return {
            "kcal_burned": payload.duration_min * 8,
            "basis": "Fallback estimate — could not reach AI.",
        }


@router.delete("/cache")
def delete_cached_plan(user_id: int, plan_type: str, db: Session = Depends(get_db)):
    today = date.today().isoformat()

    db.query(GeneratedPlan).filter(
        GeneratedPlan.user_id == user_id,
        GeneratedPlan.date == today,
        GeneratedPlan.plan_type == plan_type,
    ).delete()
    db.commit()

    return {"status": "ok"}
