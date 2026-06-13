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
| Editor     | VS Code        | Claude Code extension for agentic scaffolding           |

---

## Project folder structure

```
fitness-app/
├── DESIGN.md                  ← this file
├── backend/
│   ├── main.py                ← FastAPI entry point
│   ├── engine.py              ← calorie adjustment logic (pure functions)
│   ├── models.py              ← SQLAlchemy ORM models
│   ├── database.py            ← DB connection + session setup
│   └── routes/
│       ├── users.py           ← POST /users, GET /users/{id}
│       ├── workouts.py        ← POST /workouts, GET /workouts
│       └── targets.py         ← GET /targets/today
└── frontend/
    └── src/
        ├── App.jsx            ← root component, controls screen routing
        ├── index.js           ← mounts app to DOM
        ├── api.js             ← all fetch calls to FastAPI backend
        └── components/
            ├── Onboarding.jsx ← first-launch profile setup (BUILT)
            ├── Dashboard.jsx  ← daily targets view (TODO)
            └── WorkoutLogger.jsx ← log a session (TODO)
```

---

## Database schema (SQLite → SQLAlchemy)

### `users`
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

### `workouts`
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

### `daily_targets`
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

### `weekly_schedule`
| Column           | Type    | Notes                                      |
|------------------|---------|--------------------------------------------|
| id               | INTEGER | primary key                                |
| user_id          | INTEGER | foreign key → users.id                     |
| day_of_week      | INTEGER | 0=Monday … 6=Sunday                        |
| workout_type     | TEXT    | default workout for that day               |
| intensity        | TEXT    | default intensity                          |

---

## The adjustment engine — engine.py (BUILT)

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

### Key design principles for this file
- **Never hardcode around wrestling or hypertrophy** — logic must work for any sport/goal
- **Pure functions only** — no DB calls, no HTTP requests in this file
- **adjustment_reason is a first-class output** — not an afterthought

---

## Onboarding.jsx (BUILT)

Four-step profile setup screen shown on first launch. Collects everything engine.py needs.

### Steps
1. **Basics** — biological sex, age
2. **Body** — height (ft/in), current weight (lbs)
3. **Goal** — lose / maintain / gain, goal weight
4. **Lifestyle** — activity level (1–5), excluding logged workouts

### Key behaviours
- Live calorie preview updates in real time from step 2 onwards
- BMR/TDEE math in the component mirrors engine.py exactly (same formula, same offsets)
- `canAdvance()` blocks progression if required fields are empty or out of range
- `onComplete(profile)` prop fires with the finished profile object when user submits
- All weights/heights stored internally in metric (kg, cm); displayed in imperial (lbs, ft/in)

### How to use it in App.jsx
```jsx
// Show Onboarding if no profile exists, otherwise show Dashboard
function App() {
  const [profile, setProfile] = useState(null);

  if (!profile) {
    return <Onboarding onComplete={(p) => setProfile(p)} />;
  }
  return <Dashboard profile={profile} />;
}
```

---

## API design (FastAPI — to build)

Base URL: `http://localhost:8000`

### Endpoints needed for Phase 1

```
POST   /users                  Create user profile from onboarding data
GET    /users/{id}             Fetch profile

POST   /workouts               Log a workout for today
GET    /workouts?user_id=&date= Fetch workouts for a given day

GET    /targets/today?user_id= Compute + return today's adjusted targets
POST   /targets                Store a daily_targets record
```

### How /targets/today works
1. Fetch user profile from DB
2. Check if a workout is logged for today
3. Call `calculate_daily_targets(profile, workout)` from engine.py
4. Store result in `daily_targets` table
5. Return `DailyTargets` object as JSON

---

## Development phases

### Phase 1 — MVP (current)
- [x] Calorie adjustment engine (engine.py)
- [x] Onboarding UI (Onboarding.jsx)
- [ ] FastAPI backend + SQLite setup
- [ ] SQLAlchemy models
- [ ] API routes (users, workouts, targets)
- [ ] Dashboard — show today's adjusted targets
- [ ] Workout logger UI

### Phase 2
- [ ] Meal logging tied to daily targets
- [ ] Progress tracking (weight, lift PRs)
- [ ] Weekly summaries

### Phase 3
- [ ] Volume/intensity trend-based adjustments
- [ ] Body composition data informing targets
- [ ] Periodization support

---

## Running the app locally

```bash
# Backend
cd backend
pip install fastapi uvicorn sqlalchemy
uvicorn main:app --reload
# → API running at http://localhost:8000
# → Auto docs at http://localhost:8000/docs

# Frontend
cd frontend
npm install
npm run dev
# → React app at http://localhost:5173
```

Run both in split terminal panes inside VS Code.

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

---

## What to tell Claude Code at the start of a session

> "Read DESIGN.md first. I'm building a fitness app that dynamically adjusts
> daily calorie targets based on workout type. engine.py and Onboarding.jsx are
> already built and in the project. Today I want to [specific task]."