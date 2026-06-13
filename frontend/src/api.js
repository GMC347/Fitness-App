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
export function saveProfile(profile) {
  return request("/profile", {
    method: "POST",
    body: JSON.stringify(profile),
  });
}

export function getProfile() {
  return request("/profile");
}

// ─── Daily targets ───────────────────────────────────────────────────────────

// Returns the DailyTargets shape from engine.py:
// { kcal, protein_g, carbs_g, fat_g, baseline_kcal, adjustment_kcal, adjustment_reason, is_training_day }
export function getDailyTargets(date) {
  const query = date ? `?date=${date}` : "";
  return request(`/daily-targets${query}`);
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
