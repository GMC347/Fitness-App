/**
 * api.js
 * ------
 * All fetch calls to the FastAPI backend live here, so components never
 * touch `fetch` directly. Keeps the request/response shape (snake_case,
 * matching engine.py's dataclasses) in one place.
 */

const BASE_URL = "http://localhost:8000";

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`API ${options.method || "GET"} ${path} failed: ${res.status} ${detail}`);
  }

  if (res.status === 204) return null;
  return res.json();
}

// ─── Profile ─────────────────────────────────────────────────────────────────

// profile shape matches Onboarding's onComplete payload:
// { sex, age, weightKg, heightCm, goal, goalWeightKg, activityLevel, baselineTdee }
// The backend's POST /users expects snake_case fields, so we translate here.
export function saveProfile(profile) {
  return request("/users", {
    method: "POST",
    body: JSON.stringify({
      sex: profile.sex,
      age: profile.age,
      weight_kg: profile.weightKg,
      height_cm: profile.heightCm,
      goal: profile.goal,
      goal_weight_kg: profile.goalWeightKg,
      activity_level: profile.activityLevel,
    }),
  });
}

export function getProfile(userId) {
  return request(`/users/${userId}`);
}

// ─── Daily targets ───────────────────────────────────────────────────────────

// Returns the DailyTargets shape from engine.py:
// { kcal, protein_g, carbs_g, fat_g, baseline_kcal, adjustment_kcal, adjustment_reason, is_training_day }
export function getDailyTargets(userId) {
  return request(`/targets/today?user_id=${userId}`);
}

// ─── Workouts ────────────────────────────────────────────────────────────────

// workout shape: { workout_type, intensity, duration_min, notes, date }
export function logWorkout(workout) {
  return request("/workouts", {
    method: "POST",
    body: JSON.stringify(workout),
  });
}

export function getWorkout(date) {
  const query = date ? `?date=${date}` : "";
  return request(`/workouts${query}`);
}

// ─── Bodyweight progress ─────────────────────────────────────────────────────

// Logs today's bodyweight for the user.
export function logWeight(userId, weightLbs) {
  return request("/progress/weight", {
    method: "POST",
    body: JSON.stringify({
      user_id: userId,
      date: new Date().toISOString().slice(0, 10),
      weight_lbs: weightLbs,
    }),
  });
}

// Returns all weight entries for the user, ordered by date ascending:
// [{ id, user_id, date, weight_lbs, created_at }]
export function getWeightHistory(userId) {
  return request(`/progress/weight?user_id=${userId}`);
}

// ─── Generated plans ─────────────────────────────────────────────────────────

// targets shape: { kcal, protein_g, carbs_g, fat_g, goal }
// Returns a JSON array of meal objects: { meal, time, items: [{ name, kcal, protein, carbs, fat }] }
export function generateMealPlan(targets) {
  return request("/plans/meal", {
    method: "POST",
    body: JSON.stringify(targets),
  });
}

// params shape: { goal, available_days, experience }
// Returns a JSON object keyed by day name (Monday-Sunday), each with
// { type, label, sub, exercises: [{ name, sets, reps }] }
export function generateLiftingPlan(params) {
  return request("/plans/lifting", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

// Deletes today's cached plan for the given user/plan_type so the next
// generate call produces a fresh result instead of returning the cache.
export function deleteCachedPlan(userId, planType) {
  return request(`/plans/cache?user_id=${userId}&plan_type=${planType}`, {
    method: "DELETE",
  });
}

// input: free-text food description, e.g. "two eggs and toast with butter"
// Returns a JSON object: { name, kcal, protein, carbs, fat }
export function parseFoodInput(input) {
  return request("/plans/parse-food", {
    method: "POST",
    body: JSON.stringify({ input }),
  });
}

// Returns a JSON object: { kcal_burned, basis }
export function estimateCalories(activityType, durationMin, weightKg) {
  return request("/plans/estimate-calories", {
    method: "POST",
    body: JSON.stringify({
      activity_type: activityType,
      duration_min: durationMin,
      weight_kg: weightKg,
    }),
  });
}

// Logs a non-lifting activity via the existing /workouts endpoint.
export function logActivity(payload) {
  return request("/workouts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Generates a single post-workout snack/meal scaled to the given calorie
// amount and appends it to today's cached meal plan. Returns the full,
// updated meal plan array.
export function addPostWorkoutSnack(userId, kcal, goal) {
  return request("/plans/post-workout-snack", {
    method: "POST",
    body: JSON.stringify({ user_id: userId, kcal, goal }),
  });
}
