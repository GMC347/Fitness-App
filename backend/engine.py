"""
engine.py — Calorie Adjustment Engine
======================================
Pure function module: no database, no HTTP, no side effects.
All logic lives here so it can be tested independently of the app.

Usage:
    from engine import calculate_daily_targets
    result = calculate_daily_targets(profile, workout)
"""

from dataclasses import dataclass, field
from enum import Enum
from typing import Optional


# ---------------------------------------------------------------------------
# Enums — workout classification
# ---------------------------------------------------------------------------

class WorkoutType(Enum):
    """
    Broad workout categories that drive calorie adjustments.
    Designed to be generic — not hardcoded around any sport.
    Add new types here as the app grows (e.g. SWIMMING, CYCLING).
    """
    REST            = "rest"
    UPPER_LIGHT     = "upper_light"      # e.g. isolation work, light accessory
    UPPER_MODERATE  = "upper_moderate"   # e.g. bench press, rows, overhead
    LOWER_LIGHT     = "lower_light"      # e.g. leg curls, lunges
    LOWER_HEAVY     = "lower_heavy"      # e.g. squats, deadlifts, heavy RDLs
    FULL_BODY       = "full_body"        # e.g. Olympic lifts, CrossFit-style
    CONDITIONING    = "conditioning"     # e.g. running, wrestling practice, HIIT
    SPORT_PRACTICE  = "sport_practice"   # e.g. wrestling, basketball — sustained effort


class IntensityLevel(Enum):
    """
    Intensity modifier applied on top of workout type.
    LOW = below planned effort, HIGH = pushed past baseline.
    """
    LOW      = "low"
    MODERATE = "moderate"
    HIGH     = "high"


class Goal(Enum):
    """
    User's current dietary goal — shifts the baseline target up or down.
    """
    LOSE   = "lose"       # caloric deficit
    MAINTAIN = "maintain" # at TDEE
    GAIN   = "gain"       # caloric surplus (hypertrophy)


class BiologicalSex(Enum):
    MALE   = "male"
    FEMALE = "female"


# ---------------------------------------------------------------------------
# Data classes — inputs and outputs
# ---------------------------------------------------------------------------

@dataclass
class UserProfile:
    """
    All the static user data needed to compute a baseline TDEE.

    Fields:
        age_years       : integer years
        weight_kg       : current body weight in kilograms
        height_cm       : height in centimeters
        sex             : BiologicalSex (affects BMR formula)
        goal            : Goal enum — drives the surplus/deficit offset
        goal_weight_kg  : target weight (used to scale deficit/surplus intensity)
        activity_level  : 1–5 scale (see ACTIVITY_MULTIPLIERS below)
    """
    age_years:      int
    weight_kg:      float
    height_cm:      float
    sex:            BiologicalSex
    goal:           Goal
    goal_weight_kg: float
    activity_level: int = 2   # 1 = sedentary, 5 = very active (outside training)


@dataclass
class WorkoutLog:
    """
    A single day's training input — either a logged session or a schedule entry.

    Fields:
        workout_type    : WorkoutType enum
        intensity       : IntensityLevel enum
        duration_min    : session duration in minutes (optional — used for conditioning)
        notes           : free text stored in adjustment_reason for transparency
    """
    workout_type:   WorkoutType
    intensity:      IntensityLevel = IntensityLevel.MODERATE
    duration_min:   Optional[int] = None
    notes:          str = ""


@dataclass
class DailyTargets:
    """
    The final output of the engine — everything the dashboard needs to display.

    Fields:
        kcal            : adjusted total calories for the day
        protein_g       : protein target in grams
        carbs_g         : carbohydrate target in grams (primary lever on training days)
        fat_g           : fat target in grams
        baseline_kcal   : rest day TDEE before any training adjustment
        adjustment_kcal : the delta added (0 on rest days)
        adjustment_reason : human-readable explanation for UI transparency
        is_training_day : quick flag for dashboard rendering
    """
    kcal:               int
    protein_g:          int
    carbs_g:            int
    fat_g:              int
    baseline_kcal:      int
    adjustment_kcal:    int
    adjustment_reason:  str
    is_training_day:    bool


# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

# Mifflin-St Jeor activity multipliers (sedentary → extra active)
ACTIVITY_MULTIPLIERS = {
    0: 1.2,   # self-tracking mode — starts sedentary, adjusts weekly based on logged activity
    1: 1.2,   # sedentary — desk job, no exercise outside training
    2: 1.375, # lightly active — 1–3 days light exercise per week
    3: 1.55,  # moderately active — 3–5 days moderate exercise
    4: 1.725, # very active — hard training 6–7 days
    5: 1.9,   # extra active — physical job + hard training
}

# Calorie adjustment ranges per workout type, keyed by intensity.
# Tuple = (min_kcal, max_kcal) added on top of TDEE.
# We take the midpoint by default; intensity shifts us toward min or max.
#
# Design note: these are evidence-informed starting points, not gospel.
# Phase 3 will replace static ranges with volume × intensity calculations.
WORKOUT_ADJUSTMENTS: dict[WorkoutType, dict[IntensityLevel, tuple[int, int]]] = {
    WorkoutType.REST:           {l: (0, 0)       for l in IntensityLevel},
    WorkoutType.UPPER_LIGHT:    {
        IntensityLevel.LOW:      (150, 200),
        IntensityLevel.MODERATE: (200, 275),
        IntensityLevel.HIGH:     (275, 350),
    },
    WorkoutType.UPPER_MODERATE: {
        IntensityLevel.LOW:      (200, 275),
        IntensityLevel.MODERATE: (275, 350),
        IntensityLevel.HIGH:     (350, 450),
    },
    WorkoutType.LOWER_LIGHT: {
        IntensityLevel.LOW:      (200, 275),
        IntensityLevel.MODERATE: (275, 375),
        IntensityLevel.HIGH:     (375, 450),
    },
    WorkoutType.LOWER_HEAVY: {
        IntensityLevel.LOW:      (300, 400),
        IntensityLevel.MODERATE: (400, 500),
        IntensityLevel.HIGH:     (500, 600),
    },
    WorkoutType.FULL_BODY: {
        IntensityLevel.LOW:      (300, 400),
        IntensityLevel.MODERATE: (400, 500),
        IntensityLevel.HIGH:     (500, 650),
    },
    WorkoutType.CONDITIONING: {
        IntensityLevel.LOW:      (250, 350),
        IntensityLevel.MODERATE: (350, 450),
        IntensityLevel.HIGH:     (450, 550),
    },
    WorkoutType.SPORT_PRACTICE: {
        IntensityLevel.LOW:      (300, 400),
        IntensityLevel.MODERATE: (400, 500),
        IntensityLevel.HIGH:     (500, 600),
    },
}

# How much of the training day adjustment comes from carbs vs fat.
# Protein stays nearly fixed — it doesn't need to spike on training days.
# Roughly 70% of extra calories come from carbs, 30% from fat.
CARB_SPLIT    = 0.70
FAT_SPLIT     = 0.30
KCAL_PER_CARB = 4.0
KCAL_PER_FAT  = 9.0

# Goal-based calorie offsets applied to baseline TDEE.
# These are conservative starting points — most apps use 300–500 for bulk/cut.
# Scale is clamped so large goal_weight deltas don't produce extreme deficits.
GOAL_OFFSETS = {
    Goal.LOSE:     -400,   # moderate deficit; preserves muscle
    Goal.MAINTAIN:    0,
    Goal.GAIN:      300,   # lean bulk; minimises excess fat gain
}


# ---------------------------------------------------------------------------
# Core functions
# ---------------------------------------------------------------------------

def calculate_bmr(profile: UserProfile) -> float:
    """
    Mifflin-St Jeor equation — the most validated BMR formula for general use.

    Male:   BMR = 10W + 6.25H - 5A + 5
    Female: BMR = 10W + 6.25H - 5A - 161

    W = weight in kg, H = height in cm, A = age in years.
    """
    bmr = (10 * profile.weight_kg) + (6.25 * profile.height_cm) - (5 * profile.age_years)
    if profile.sex == BiologicalSex.MALE:
        bmr += 5
    else:
        bmr -= 161
    return bmr


def calculate_baseline_tdee(profile: UserProfile) -> int:
    """
    TDEE = BMR × activity multiplier + goal offset.
    This is the rest day calorie target — training adjustments stack on top.
    """
    multiplier = ACTIVITY_MULTIPLIERS.get(profile.activity_level, 1.375)
    bmr        = calculate_bmr(profile)
    tdee       = bmr * multiplier
    goal_delta = GOAL_OFFSETS[profile.goal]
    return round(tdee + goal_delta)


def calculate_training_adjustment(workout: WorkoutLog) -> int:
    """
    Returns the additional calories to add on a training day.
    Takes the midpoint of the range, then nudges toward min/max by intensity.
    """
    if workout.workout_type == WorkoutType.REST:
        return 0

    range_by_intensity = WORKOUT_ADJUSTMENTS[workout.workout_type]
    low, high = range_by_intensity[workout.intensity]

    # Midpoint of the range
    adjustment = (low + high) / 2

    # Duration bonus for conditioning — extra 2 kcal/min beyond 45 min
    # Rationale: a 90-min wrestling practice burns meaningfully more than 45 min.
    if workout.workout_type in (WorkoutType.CONDITIONING, WorkoutType.SPORT_PRACTICE):
        if workout.duration_min and workout.duration_min > 45:
            extra_minutes = workout.duration_min - 45
            adjustment += extra_minutes * 2

    return round(adjustment)


def calculate_macros(
    baseline_kcal: int,
    adjustment_kcal: int,
    weight_kg: float,
    goal: Goal,
) -> tuple[int, int, int]:
    """
    Returns (protein_g, carbs_g, fat_g) for the day.

    Protein strategy:
        - Set at 2.0g per kg bodyweight — high end of research-supported range.
        - Stays constant regardless of training day. Protein synthesis doesn't
          meaningfully increase with more dietary protein above this threshold.

    Carb strategy:
        - Rest day carbs fill remaining calories after protein and fat.
        - Training day extra calories are split 70% carbs / 30% fat (CARB_SPLIT).
        - This mimics the "carb timing" principle: fuel for and recovery from training.

    Fat strategy:
        - Set at ~25% of baseline TDEE on rest days.
        - Gets a small bump (30% of training adjustment) on training days.
    """
    # Protein: fixed relative to bodyweight
    protein_g = round(2.0 * weight_kg)

    # Baseline fat: ~25% of rest-day calories
    baseline_fat_kcal = baseline_kcal * 0.25
    baseline_fat_g    = round(baseline_fat_kcal / KCAL_PER_FAT)

    # Baseline carbs: fill remaining calories
    protein_kcal      = protein_g * 4
    baseline_carb_kcal = baseline_kcal - protein_kcal - baseline_fat_kcal
    baseline_carbs_g  = round(baseline_carb_kcal / KCAL_PER_CARB)

    if adjustment_kcal == 0:
        return protein_g, baseline_carbs_g, baseline_fat_g

    # Training day: distribute adjustment across carbs and fat
    extra_carb_kcal = adjustment_kcal * CARB_SPLIT
    extra_fat_kcal  = adjustment_kcal * FAT_SPLIT

    total_carbs_g = round(baseline_carbs_g + (extra_carb_kcal / KCAL_PER_CARB))
    total_fat_g   = round(baseline_fat_g   + (extra_fat_kcal  / KCAL_PER_FAT))

    return protein_g, total_carbs_g, total_fat_g


def build_adjustment_reason(
    workout: Optional[WorkoutLog],
    baseline_kcal: int,
    adjustment_kcal: int,
) -> str:
    """
    Generates the human-readable explanation stored in daily_targets.adjustment_reason.
    This is the transparency layer — users see WHY their targets changed.
    """
    if workout is None or workout.workout_type == WorkoutType.REST:
        return "Rest day — targets set to your baseline TDEE."

    type_labels = {
        WorkoutType.UPPER_LIGHT:    "light upper body session",
        WorkoutType.UPPER_MODERATE: "moderate upper body session",
        WorkoutType.LOWER_LIGHT:    "light lower body session",
        WorkoutType.LOWER_HEAVY:    "heavy lower body session (compound lifts)",
        WorkoutType.FULL_BODY:      "full body session",
        WorkoutType.CONDITIONING:   "conditioning session",
        WorkoutType.SPORT_PRACTICE: "sport practice",
    }

    intensity_labels = {
        IntensityLevel.LOW:      "lower than usual intensity",
        IntensityLevel.MODERATE: "moderate intensity",
        IntensityLevel.HIGH:     "high intensity",
    }

    type_str      = type_labels.get(workout.workout_type, "training session")
    intensity_str = intensity_labels.get(workout.intensity, "moderate intensity")

    reason = (
        f"Training day — {type_str} at {intensity_str}. "
        f"Targets increased by {adjustment_kcal} kcal above your "
        f"{baseline_kcal} kcal baseline. "
        f"Extra calories weighted toward carbohydrates to support "
        f"performance and glycogen replenishment."
    )

    if workout.notes:
        reason += f" Note: {workout.notes}"

    return reason


# ---------------------------------------------------------------------------
# Main entry point
# ---------------------------------------------------------------------------

def calculate_daily_targets(
    profile: UserProfile,
    workout: Optional[WorkoutLog] = None,
) -> DailyTargets:
    """
    Top-level function. Takes a user profile and an optional workout log,
    returns a fully calculated DailyTargets object ready to store and display.

    Args:
        profile : UserProfile — static user data
        workout : WorkoutLog or None — None treated as a rest day

    Returns:
        DailyTargets — calories, macros, and explanation for the day
    """
    # Step 1: rest day baseline
    baseline_kcal = calculate_baseline_tdee(profile)

    # Step 2: training adjustment (0 on rest days)
    adjustment_kcal = 0
    is_training_day = False

    if workout and workout.workout_type != WorkoutType.REST:
        adjustment_kcal = calculate_training_adjustment(workout)
        is_training_day = True

    # Step 3: total calories
    total_kcal = baseline_kcal + adjustment_kcal

    # Step 4: macro split
    protein_g, carbs_g, fat_g = calculate_macros(
        baseline_kcal, adjustment_kcal, profile.weight_kg, profile.goal
    )

    # Step 5: transparency string
    reason = build_adjustment_reason(workout, baseline_kcal, adjustment_kcal)

    return DailyTargets(
        kcal             = total_kcal,
        protein_g        = protein_g,
        carbs_g          = carbs_g,
        fat_g            = fat_g,
        baseline_kcal    = baseline_kcal,
        adjustment_kcal  = adjustment_kcal,
        adjustment_reason= reason,
        is_training_day  = is_training_day,
    )


# ---------------------------------------------------------------------------
# Quick smoke test — run with: python engine.py
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    # Example: Gavin's approximate profile
    gavin = UserProfile(
        age_years      = 19,
        weight_kg      = 84,    # ~185 lbs
        height_cm      = 180,   # ~5'11"
        sex            = BiologicalSex.MALE,
        goal           = Goal.GAIN,
        goal_weight_kg = 78.5,
        activity_level = 2,
    )

    scenarios = [
        ("Rest day",               None),
        ("Light upper body",       WorkoutLog(WorkoutType.UPPER_LIGHT,    IntensityLevel.MODERATE)),
        ("Heavy lower body",       WorkoutLog(WorkoutType.LOWER_HEAVY,    IntensityLevel.HIGH)),
        ("Wrestling practice 90m", WorkoutLog(WorkoutType.SPORT_PRACTICE, IntensityLevel.HIGH, duration_min=90)),
        ("Conditioning moderate",  WorkoutLog(WorkoutType.CONDITIONING,   IntensityLevel.MODERATE, duration_min=45)),
    ]

    print(f"{'Scenario':<30} {'kcal':>6} {'Δkcal':>6} {'P':>5} {'C':>5} {'F':>5}")
    print("-" * 62)
    for label, workout in scenarios:
        t = calculate_daily_targets(gavin, workout)
        print(f"{label:<30} {t.kcal:>6} {t.adjustment_kcal:>+6} {t.protein_g:>5}g {t.carbs_g:>5}g {t.fat_g:>5}g")

    print()
    # Show the transparency string for one example
    t = calculate_daily_targets(gavin, WorkoutLog(WorkoutType.LOWER_HEAVY, IntensityLevel.HIGH))
    print("Adjustment reason:")
    print(f"  {t.adjustment_reason}")