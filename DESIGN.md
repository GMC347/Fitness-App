# Fitness App — Design Brief & Build Context

This file is the source of truth for the project. Read it before making any changes.
Hand it to Claude Code at the start of every session to get it up to speed.

---

## What this app is

A fitness app that bridges weight training and nutrition tracking. The core differentiator
is that most apps treat training and diet separately — this one unifies them by automatically
adjusting daily calorie and macro targets based on what workout was logged that day.

The app is always transparent about *why* targets changed — not just silently updating numbers.

**Built by:** Gavin — D1 wrestler, first-year college student. Python-comfortable, still
learning React. Personal use first, portfolio + potential product long term.

---

## Tech stack

| Layer      | Choice         | Reason                                                  |
|------------|----------------|---------------------------------------------------------|
| Frontend   | React (Vite)   | Prior experience, component reuse from meal plan app    |
| Backend    | FastAPI        | Pydantic type safety, auto docs at /docs, async-native  |
| ORM        | SQLAlchemy     | Single connection string swap to move from SQLite → PG  |
| Database   | SQLite (now)   | Zero config for dev; PostgreSQL when scaling            |
| AI         | Anthropic API  | claude-sonnet-4-6 for meal plans, lifting plans, food parsing |
| Editor     | VS Code        | Claude Code extension for agentic scaffolding           |

---

## Project folder structure

```
fitness-app/
├── DESIGN.md                      ← this file
├── .gitignore                     ← excludes .env, __pycache__, node_modules
├── backend/
│   ├── main.py                    ← FastAPI entry point, CORS, router registration
│   ├── engine.py                  ← calorie adjustment logic (pure functions) ✅
│   ├── models.py                  ← SQLAlchemy ORM models ✅
│   ├── database.py                ← DB connection + session setup ✅
│   ├── requirements.txt           ← fastapi, uvicorn, sqlalchemy, anthropic, python-dotenv
│   ├── .env                       ← ANTHROPIC_API_KEY (never commit this)
│   └── routes/
│       ├── users.py               ← POST /users, GET /users/{id} ✅
│       ├── workouts.py            ← POST /workouts, GET /workouts ✅
│       ├── targets.py             ← GET /targets/today ✅
│       ├── plans.py               ← POST /plans/meal, /plans/lifting, /plans/parse-food
│       └── progress.py            ← POST /progress/weight, GET /progress/weight
└── frontend/
    └── src/
        ├── App.jsx                ← root component, controls screen routing ✅
        ├── index.js               ← mounts app to DOM
        ├── api.js                 ← all fetch calls to FastAPI backend ✅
        └── components/
            ├── Onboarding.jsx     ← first-launch profile setup ✅
            ├── Dashboard.jsx      ← daily targets, meal plan, lifting plan ✅
            ├── WorkoutLogger.jsx  ← log a session ✅
            └── WeeklySummary.jsx  ← weekly stats + bodyweight chart (Phase 2)
```

---

## Database schema (SQLite → SQLAlchemy)

### `users` ✅
| Column           | Type    | Notes                                    |
|------------------|---------|------------------------------------------|
| id               | INTEGER | primary key, autoincrement               |
| sex              | TEXT    | "male" or "female"                       |
| age              | INTEGER |                                          |
| weight_kg        | REAL    |                                          |
| height_cm        | REAL    |                                          |
| goal             | TEXT    | "lose", "maintain", "gain"               |
| goal_weight_kg   | REAL    |                                          |
| activity_level   | INTEGER | 1–5 scale (see engine.py)                |
| baseline_tdee    | INTEGER | computed on save, stored for quick reads |
| created_at       | TEXT    | ISO timestamp                            |

### `workouts` ✅
| Column       | Type    | Notes                                         |
|--------------|---------|-----------------------------------------------|
| id           | INTEGER | primary key                                   |
| user_id      | INTEGER | foreign key → users.id                        |
| date         | TEXT    | ISO date string "YYYY-MM-DD"                  |
| workout_type | TEXT    | enum string — see WorkoutType in engine.py    |
| intensity    | TEXT    | "low", "moderate", "high"                     |
| duration_min | INTEGER | nullable — used for conditioning bonus        |
| notes        | TEXT    | nullable                                      |
| created_at   | TEXT    | ISO timestamp                                 |

### `daily_targets` ✅
| Column             | Type    | Notes                                       |
|--------------------|---------|---------------------------------------------|
| id                 | INTEGER | primary key                                 |
| user_id            | INTEGER | foreign key → users.id                      |
| date               | TEXT    | ISO date string "YYYY-MM-DD"                |
| kcal               | INTEGER | adjusted total for the day                  |
| protein_g          | INTEGER |                                             |
| carbs_g            | INTEGER |                                             |
| fat_g              | INTEGER |                                             |
| baseline_kcal      | INTEGER | rest day TDEE before adjustment             |
| adjustment_kcal    | INTEGER | delta added (0 on rest days)                |
| adjustment_reason  | TEXT    | human-readable explanation — shown in UI    |
| is_training_day    | BOOLEAN |                                             |
| created_at         | TEXT    | ISO timestamp                               |

### `weekly_schedule` ✅
| Column           | Type    | Notes                                      |
|------------------|---------|--------------------------------------------|
| id               | INTEGER | primary key                                |
| user_id          | INTEGER | foreign key → users.id                     |
| day_of_week      | INTEGER | 0=Monday … 6=Sunday                        |
| workout_type     | TEXT    | default workout for that day               |
| intensity        | TEXT    | default intensity                          |

### `weight_entries` (Phase 2)
| Column       | Type    | Notes                                         |
|--------------|---------|-----------------------------------------------|
| id           | INTEGER | primary key                                   |
| user_id      | INTEGER | foreign key → users.id                        |
| date         | TEXT    | ISO date string "YYYY-MM-DD"                  |
| weight_lbs   | REAL    |                                               |
| created_at   | TEXT    | ISO timestamp                                 |

---

## The adjustment engine — engine.py ✅ COMPLETE

The most important file. Pure Python functions — no database, no HTTP, fully testable alone.

### How it works

```
UserProfile + WorkoutLog → calculate_daily_targets() → DailyTargets
```

**Step 1 — BMR** via Mifflin-St Jeor:
- Male:   BMR = 10W + 6.25H − 5A + 5
- Female: BMR = 10W + 6.25H − 5A − 161

**Step 2 — TDEE** = BMR × activity multiplier + goal offset
- Activity multipliers: {1: 1.2, 2: 1.375, 3: 1.55, 4: 1.725, 5: 1.9}
- Goal offsets: {lose: −400, maintain: 0, gain: +300}

**Step 3 — Training adjustment** stacked on top of TDEE:

| Workout type     | Low         | Moderate    | High        |
|------------------|-------------|-------------|-------------|
| upper_light      | +150–200    | +200–275    | +275–350    |
| upper_moderate   | +200–275    | +275–350    | +350–450    |
| lower_light      | +200–275    | +275–375    | +375–450    |
| lower_heavy      | +300–400    | +400–500    | +500–600    |
| full_body        | +300–400    | +400–500    | +500–650    |
| conditioning     | +250–350    | +350–450    | +450–550    |
| sport_practice   | +300–400    | +400–500    | +500–600    |

Duration bonus: conditioning/sport_practice sessions over 45 min get +2 kcal per extra minute.

**Step 4 — Macros:**
- Protein: fixed at 2.0g × bodyweight_kg (stays constant on training days)
- Extra training calories split: 70% carbs, 30% fat
- Carbs are the primary lever on training days

**Step 5 — Transparency string** stored in `adjustment_reason`, displayed verbatim in the UI.

### Sample output (Gavin's profile, ~185 lbs, 5'11", 19yo, goal: gain)

```
Scenario                         kcal  Δkcal     P     C     F
──────────────────────────────────────────────────────────────
Rest day                         2878     +0   168g   372g    80g
Light upper body                 3116   +238   168g   414g    88g
Heavy lower body                 3428   +550   168g   468g    98g
Wrestling practice 90m           3518   +640   168g   484g  101g
Conditioning moderate            3278   +400   168g   442g    93g
```

### Key design principles
- **Never hardcode around wrestling or hypertrophy** — logic must work for any sport/goal
- **Pure functions only** — no DB calls, no HTTP requests in this file
- **adjustment_reason is a first-class output** — not an afterthought

---

## Components — current state

### Onboarding.jsx ✅ COMPLETE
Four-step profile setup shown on first launch.
- Step 1: Biological sex + age
- Step 2: Height (ft/in) + current weight (lbs)
- Step 3: Goal (lose/maintain/gain) + goal weight
- Step 4: Activity level (1–5, excluding logged workouts)
- Live calorie preview updates in real time from step 2 onwards
- Edit mode: accepts `initialValues` prop to pre-fill all fields
- `onComplete(profile)` fires with finished profile object
- `onCancel()` returns to dashboard without saving

### Dashboard.jsx ✅ COMPLETE
Main screen after onboarding. Three tabs:
- **Today's Targets** — calorie ring, macro progress bars, food logging input, adjustment reason
- **Meal Plan** — accordion meal cards with per-item checkboxes that feed calorie tracker
- **Lifting Plan** — weekly program with supersets, weight inputs per exercise
- Weekly day selector (Mon–Sun) drives which plan is shown
- Generated plans persist across tab switches (state lifted to Dashboard level)
- Checked food items accumulate into consumed totals in real time
- `onEditProfile` prop opens Onboarding in edit mode
- `onLogWorkout` prop navigates to WorkoutLogger
- `onViewSummary` prop navigates to WeeklySummary (Phase 2)

### WorkoutLogger.jsx ✅ COMPLETE
Log today's training session.
- Workout type dropdown maps to engine.py WorkoutType enums
- Intensity selector (low/moderate/high)
- Optional duration (minutes) and notes fields
- Calls `logWorkout()` from api.js on submit
- `onDone` prop returns to dashboard

### WeeklySummary.jsx (Phase 2 — to build)
Weekly stats screen.
- 2×2 stat grid: days on target, avg protein, total workouts, weight change
- Bodyweight line chart using recharts
- Pulls real weight history from `/progress/weight` via api.js
- `onClose` prop returns to dashboard

---

## API design

Base URL: `http://localhost:8000`

### Phase 1 endpoints ✅ COMPLETE

```
POST   /users                        Create user profile from onboarding
GET    /users/{id}                   Fetch profile
POST   /workouts                     Log a workout
GET    /workouts?user_id=&date=      Fetch workouts for a day
GET    /targets/today?user_id=       Compute + return today's adjusted targets
POST   /targets                      Store a daily_targets record
```

### Phase 2 endpoints (to build)

```
POST   /plans/meal                   Generate AI meal plan via Anthropic API
POST   /plans/lifting                Generate AI lifting plan via Anthropic API
POST   /plans/parse-food             Parse natural language food input into macros
POST   /progress/weight              Log a bodyweight entry
GET    /progress/weight?user_id=     Fetch all weight entries for a user
```

### How /plans/meal works
1. Receive kcal, protein_g, carbs_g, fat_g, goal from frontend
2. Build a prompt with the user's exact targets
3. Call claude-sonnet-4-6 via Anthropic API, max_tokens=1500
4. Parse JSON response into meal array
5. Return structured meal plan to frontend

### How /plans/parse-food works
1. Receive free-text food description (e.g. "two eggs and toast with butter")
2. Send to claude-sonnet-4-6, ask for JSON with kcal, protein, carbs, fat
3. Return parsed nutrition object to frontend
4. Frontend adds it to consumed totals in the calorie tracker

---

## Anthropic API integration (Phase 2)

Model: always use `claude-sonnet-4-6`

API key stored in `backend/.env`:
```
ANTHROPIC_API_KEY=sk-ant-...
```

Loaded in `main.py` via:
```python
from dotenv import load_dotenv
load_dotenv()
```

Never commit the `.env` file. It is in `.gitignore`.

### Prompt patterns

**Meal plan prompt:**
```
Generate a one day meal plan hitting exactly {kcal} calories with {protein_g}g protein,
{carbs_g}g carbs, {fat_g}g fat. Return only a JSON array of meal objects. Each meal
object must have: meal (string), time (string), and items (array of objects with name,
kcal, protein, carbs, fat as numbers). No extra text, no markdown.
```

**Lifting plan prompt:**
```
Generate a weekly lifting plan for someone with goal: {goal}, training {available_days}
days per week, experience level: {experience}. Return only a JSON object where keys are
day names (Monday through Sunday) and values are objects with: type (string), label
(string), sub (string), and exercises (array of objects with name, sets, reps, notes).
Rest days have type "rest" and empty exercises array. No extra text, no markdown.
```

**Food parsing prompt:**
```
Parse this food description into nutrition data: {input}. Return only a JSON object
with fields: name (string), kcal (number), protein (number), carbs (number), fat
(number). Round all numbers to nearest integer. No extra text, no markdown.
```

---

## Frontend api.js — function index

### Phase 1 (built) ✅
| Function | Method | Endpoint | Purpose |
|---|---|---|---|
| `saveProfile(profile)` | POST | /users | Save onboarding profile |
| `getProfile(userId)` | GET | /users/{id} | Fetch saved profile |
| `logWorkout(payload)` | POST | /workouts | Log today's workout |
| `getDailyTargets(userId)` | GET | /targets/today | Get today's adjusted targets |

### Phase 2 (to build)
| Function | Method | Endpoint | Purpose |
|---|---|---|---|
| `generateMealPlan(targets)` | POST | /plans/meal | AI meal plan generation |
| `generateLiftingPlan(params)` | POST | /plans/lifting | AI lifting plan generation |
| `parseFoodInput(input)` | POST | /plans/parse-food | Natural language food logging |
| `logWeight(userId, weightLbs)` | POST | /progress/weight | Log bodyweight |
| `getWeightHistory(userId)` | GET | /progress/weight | Fetch weight entries |

---

## Development phases

### Phase 1 — MVP ✅ COMPLETE
- [x] Calorie adjustment engine (engine.py)
- [x] Onboarding UI with edit mode (Onboarding.jsx)
- [x] Dashboard with three tabs (Dashboard.jsx)
- [x] Workout logger (WorkoutLogger.jsx)
- [x] FastAPI backend + SQLite (main.py, database.py)
- [x] SQLAlchemy models (models.py)
- [x] API routes — users, workouts, targets
- [x] Frontend wired to backend via api.js
- [x] Profile cached in localStorage, synced to backend

### Phase 2 — AI + tracking (current)
- [ ] Step 1a: Create .env and .gitignore
- [ ] Step 1b: Create requirements.txt with anthropic + python-dotenv
- [ ] Step 1c: Add load_dotenv() to main.py
- [ ] Step 2a: Create routes/plans.py with stub POST /plans/meal
- [ ] Step 2b: Wire real Anthropic API call into /plans/meal
- [ ] Step 2c: Add generateMealPlan() to api.js
- [ ] Step 2d: Replace Dashboard meal stub with real API call
- [ ] Step 3a: Add POST /plans/lifting endpoint to plans.py
- [ ] Step 3b: Add generateLiftingPlan() to api.js
- [ ] Step 3c: Replace Dashboard lifting stub with real API call
- [ ] Step 4a: Add POST /plans/parse-food endpoint to plans.py
- [ ] Step 4b: Add parseFoodInput() to api.js
- [ ] Step 4c: Add food logging input UI to Today's Targets tab
- [ ] Step 5a: Add WeightEntry model to models.py
- [ ] Step 5b: Create routes/progress.py with weight endpoints
- [ ] Step 5c: Add logWeight() and getWeightHistory() to api.js
- [ ] Step 5d: Add bodyweight logging UI to Dashboard header
- [ ] Step 6a: Create WeeklySummary.jsx placeholder
- [ ] Step 6b: Add 2x2 stat grid to WeeklySummary
- [ ] Step 6c: Wire WeeklySummary into App.jsx screen routing
- [ ] Step 7a: Add recharts bodyweight chart to WeeklySummary
- [ ] Step 7b: Wire chart to real weight data from backend

### Phase 3 — Intelligence (future)
- [ ] Volume/intensity trend-based adjustments
- [ ] Recovery-aware calorie adjustment (cumulative fatigue)
- [ ] Rate of progress feedback (is the plan actually working?)
- [ ] Competition mode — cut planner for weigh-ins
- [ ] Body composition data informing targets
- [ ] Periodization support and recommendations
- [ ] Strava / Apple Health integration

---

## Running the app locally

```bash
# Backend
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
# → API at http://localhost:8000
# → Auto docs at http://localhost:8000/docs

# Frontend (separate terminal pane)
cd frontend
npm install
npm run dev
# → React app at http://localhost:5173
```

---

## Key decisions log

| Decision | Choice | Reason |
|---|---|---|
| BMR formula | Mifflin-St Jeor | Most validated for general populations |
| Backend framework | FastAPI over Flask | Pydantic types, auto docs, async-native |
| ORM | SQLAlchemy | Easy SQLite → PostgreSQL migration path |
| Protein on training days | Fixed (2g/kg) | No meaningful benefit above this threshold |
| Carb/fat split on training days | 70% carbs / 30% fat | Glycogen replenishment priority |
| Goal offset | Conservative (±300–400) | Minimize fat gain on bulk, preserve muscle on cut |
| Units in UI | Imperial (lbs, ft/in) | US user base; stored as metric internally |
| Adjustment reason | Stored as plain text | Displayed verbatim — no frontend logic needed |
| AI model | claude-sonnet-4-6 | Best balance of quality and speed for plan generation |
| Food logging | Natural language via Claude | Avoids needing a food database; better UX than search |
| Plan persistence | State lifted to Dashboard | Survives tab switches within a session |

---

## What to tell Claude Code at the start of a session

> "Read DESIGN.md first. This is a fitness app that dynamically adjusts daily calorie
> targets based on workout type. Phase 1 is complete — engine.py, all frontend components,
> FastAPI backend, SQLite database, and api.js are all built and working. I am now
> building Phase 2. Today I want to [paste the specific step from the Phase 2 checklist]."