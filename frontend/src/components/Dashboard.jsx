/**
 * Dashboard.jsx
 * -------------
 * Main app screen once a profile exists. Shows:
 *
 *   - Today's adjusted calorie/macro targets (with the "why" explanation)
 *   - A weekly day selector driving sample meal + lifting plans
 *   - A meal plan tab (generate / regenerate, with per-item checkboxes
 *     that feed the calorie tracker on the targets tab)
 *   - A lifting plan tab (generate / regenerate)
 *
 * Props:
 *   profile      — the user's saved profile object
 *   targets      — today's DailyTargets (kcal, protein_g, carbs_g, fat_g, ...)
 *   onEditProfile — callback to re-open Onboarding for editing
 */

import { useState, useEffect } from "react";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const TABS = [
  { id: "targets", label: "Today's Targets" },
  { id: "meal", label: "Meal Plan" },
  { id: "lifting", label: "Lifting Plan" },
];

export default function Dashboard({ profile, targets, onEditProfile }) {
  const [activeDay, setActiveDay] = useState(0);
  const [activeTab, setActiveTab] = useState("targets");

  // Generated-plan state lives here so it survives tab switches.
  const [mealStatus, setMealStatus] = useState("idle"); // "idle" | "loading" | "ready"
  const [mealPlan, setMealPlan] = useState(null);
  const [liftStatus, setLiftStatus] = useState("idle"); // "idle" | "loading" | "ready"
  const [liftPlan, setLiftPlan] = useState(null);

  // Checked food items feed the calorie tracker on Tab 1.
  const [checkedFoods, setCheckedFoods] = useState(new Set());

  const mealDay = SAMPLE_WEEK_PLAN[activeDay];
  const liftDay = LIFTING_WEEK[DAYS[activeDay]];
  const tag = MEAL_TAG_STYLES[mealDay.tag];
  const lift = LIFT_TYPE_STYLES[liftDay.type];

  const consumed = mealDay.meals
    .flatMap((m) => m.items)
    .filter((item) => checkedFoods.has(item.id))
    .reduce(
      (acc, item) => ({
        kcal: acc.kcal + item.kcal,
        protein: acc.protein + item.protein,
        carbs: acc.carbs + item.carbs,
        fat: acc.fat + item.fat,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0 }
    );

  const remaining = (targets.kcal ?? 0) - consumed.kcal;

  const toggleFood = (id) => {
    setCheckedFoods((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const generateMealPlan = () => {
    setMealPlan(null);
    setMealStatus("loading");
    setTimeout(() => {
      setMealPlan(true);
      setMealStatus("ready");
    }, 1500);
  };

  const generateLiftPlan = () => {
    setLiftPlan(null);
    setLiftStatus("loading");
    setTimeout(() => {
      setLiftPlan(true);
      setLiftStatus("ready");
    }, 1500);
  };

  return (
    <div style={styles.shell}>
      <div style={styles.card}>
        <div style={styles.headerRow}>
          <h2 style={styles.title}>Dashboard</h2>
          <button style={styles.editBtn} onClick={onEditProfile}>
            Edit profile
          </button>
        </div>

        <div style={styles.daySelector}>
          {DAYS.map((day, i) => (
            <button
              key={day}
              onClick={() => setActiveDay(i)}
              style={daySelectorBtnStyle(activeDay === i, day)}
            >
              {day.slice(0, 3)}
            </button>
          ))}
        </div>

        <div style={styles.mealDayHeaderRow}>
          <span style={styles.mealDayName}>{DAYS[activeDay]}</span>
          <span style={{ ...styles.mealDayTagBadge, background: tag.bg, color: tag.color }}>
            {mealDay.tag}
          </span>
          <span style={{ ...styles.mealDayTagBadge, background: lift.bg, color: lift.color }}>
            {liftDay.label}
          </span>
        </div>
        <p style={styles.mealDaySub}>{mealDay.tagSub} · {liftDay.sub}</p>

        <div style={styles.tabBar}>
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              style={tabStyle(activeTab === id)}
            >
              {label}
              {id === "targets" && (
                <span style={styles.tabBadge}>· {remaining.toLocaleString()} left</span>
              )}
            </button>
          ))}
        </div>

        <div style={styles.content}>
          {activeTab === "targets" && (
            <TodaysTargets
              targets={{ ...targets, is_training_day: liftDay.type !== "rest" }}
              consumed={consumed}
              mealDay={mealDay}
            />
          )}
          {activeTab === "meal" && (
            <MealPlanTab
              day={mealDay}
              status={mealStatus}
              plan={mealPlan}
              onGenerate={generateMealPlan}
              checkedFoods={checkedFoods}
              onToggleFood={toggleFood}
            />
          )}
          {activeTab === "lifting" && (
            <LiftingPlanTab
              day={liftDay}
              status={liftStatus}
              plan={liftPlan}
              onGenerate={generateLiftPlan}
            />
          )}
        </div>
      </div>
    </div>
  );
}

const MEAL_TAG_STYLES = {
  Wrestling: { bg: "#FEF3C7", color: "#92400E" },
  Double: { bg: "#FDE68A", color: "#92400E" },
  Rest: { bg: "#E0E7FF", color: "#3730A3" },
  Weights: { bg: "#DBEAFE", color: "#1D4ED8" },
};

const LIFT_TYPE_STYLES = {
  rest: { bg: "#E0E7FF", color: "#3730A3", label: "Rest" },
  push: { bg: "#DBEAFE", color: "#1D4ED8", label: "Push" },
  pull: { bg: "#DCFCE7", color: "#15803D", label: "Pull" },
  legs: { bg: "#FEE2E2", color: "#B91C1C", label: "Legs" },
  upper: { bg: "#EDE9FE", color: "#6D28D9", label: "Upper" },
  lower: { bg: "#FFEDD5", color: "#C2410C", label: "Lower" },
};

const daySelectorBtnStyle = (active) => ({
  flex: 1,
  padding: "10px 0",
  border: active ? "1.5px solid #2563EB" : "1px solid #DDDEE3",
  borderRadius: 8,
  background: active ? "#EFF6FF" : "#FFFFFF",
  color: active ? "#1D4ED8" : "#374151",
  fontWeight: active ? 600 : 500,
  fontSize: 13,
  cursor: "pointer",
  fontFamily: "inherit",
  transition: "all 120ms ease",
});

const SAMPLE_WEEK_PLAN = [
  {
    day: "Monday",
    tag: "Wrestling",
    tagSub: "Practice only",
    daily: { kcal: 2850, protein: 192, carbs: 313, fat: 82 },
    meals: [
      {
        meal: "Breakfast",
        time: "7:00 AM",
        items: [
          { id: "mon-b-0", name: "6 whole eggs scrambled w/ cheese", kcal: 420, protein: 34, carbs: 4, fat: 28 },
          { id: "mon-b-1", name: "3 slices white toast w/ butter & honey", kcal: 360, protein: 8, carbs: 58, fat: 6 },
          { id: "mon-b-2", name: "Large banana + 16 oz whole milk", kcal: 180, protein: 16, carbs: 43, fat: 0 },
        ],
      },
      {
        meal: "Lunch",
        time: "12:30 PM",
        items: [
          { id: "mon-l-0", name: "8 oz grilled chicken breast", kcal: 280, protein: 53, carbs: 0, fat: 6 },
          { id: "mon-l-1", name: "1.5 cups white rice", kcal: 290, protein: 6, carbs: 63, fat: 1 },
          { id: "mon-l-2", name: "Large fruit salad (melon, grapes, mango)", kcal: 140, protein: 2, carbs: 32, fat: 0 },
          { id: "mon-l-3", name: "1 large whole wheat roll w/ butter", kcal: 160, protein: 5, carbs: 5, fat: 9 },
        ],
      },
      {
        meal: "Dinner",
        time: "7:00 PM",
        items: [
          { id: "mon-d-0", name: "8 oz lean ground beef (93%)", kcal: 360, protein: 50, carbs: 0, fat: 16 },
          { id: "mon-d-1", name: "1.5 cups pasta w/ butter & parmesan", kcal: 380, protein: 12, carbs: 70, fat: 8 },
          { id: "mon-d-2", name: "Extra parmesan on top", kcal: 80, protein: 6, carbs: 1, fat: 6 },
          { id: "mon-d-3", name: "Garlic bread (2 slices)", kcal: 200, protein: 0, carbs: 37, fat: 2 },
        ],
      },
    ],
  },
  {
    day: "Tuesday",
    tag: "Double",
    tagSub: "Wrestling + weights",
    daily: { kcal: 3100, protein: 216, carbs: 328, fat: 104 },
    meals: [
      {
        meal: "Breakfast",
        time: "7:00 AM",
        items: [
          { id: "tue-b-0", name: "4 egg omelette w/ cheddar & diced peppers", kcal: 420, protein: 28, carbs: 4, fat: 32 },
          { id: "tue-b-1", name: "2 cups white rice w/ peanut butter & banana", kcal: 480, protein: 14, carbs: 95, fat: 6 },
          { id: "tue-b-2", name: "16 oz whole milk", kcal: 120, protein: 20, carbs: 11, fat: 2 },
        ],
      },
      {
        meal: "Lunch",
        time: "12:30 PM",
        items: [
          { id: "tue-l-0", name: "10 oz grilled chicken thighs", kcal: 380, protein: 60, carbs: 0, fat: 14 },
          { id: "tue-l-1", name: "1.5 cups brown rice", kcal: 290, protein: 7, carbs: 60, fat: 2 },
          { id: "tue-l-2", name: "Corn on the cob w/ butter", kcal: 150, protein: 4, carbs: 30, fat: 6 },
          { id: "tue-l-3", name: "Large apple + orange", kcal: 140, protein: 1, carbs: 18, fat: 4 },
        ],
      },
      {
        meal: "Dinner",
        time: "7:30 PM",
        items: [
          { id: "tue-d-0", name: "10 oz sirloin steak", kcal: 450, protein: 64, carbs: 0, fat: 22 },
          { id: "tue-d-1", name: "2 cups mashed potatoes (whole milk + butter)", kcal: 380, protein: 10, carbs: 70, fat: 10 },
          { id: "tue-d-2", name: "Dinner roll w/ butter", kcal: 160, protein: 4, carbs: 30, fat: 4 },
          { id: "tue-d-3", name: "16 oz whole milk", kcal: 130, protein: 4, carbs: 10, fat: 2 },
        ],
      },
    ],
  },
  {
    day: "Wednesday",
    tag: "Double",
    tagSub: "Wrestling + weights",
    daily: { kcal: 3100, protein: 210, carbs: 334, fat: 108 },
    meals: [
      {
        meal: "Breakfast",
        time: "7:00 AM",
        items: [
          { id: "wed-b-0", name: "Protein pancakes (4 large) w/ maple syrup", kcal: 420, protein: 24, carbs: 68, fat: 10 },
          { id: "wed-b-1", name: "4 strips turkey bacon", kcal: 160, protein: 16, carbs: 2, fat: 10 },
          { id: "wed-b-2", name: "2 eggs over easy", kcal: 140, protein: 12, carbs: 1, fat: 10 },
          { id: "wed-b-3", name: "12 oz orange juice", kcal: 290, protein: 12, carbs: 41, fat: 2 },
        ],
      },
      {
        meal: "Lunch",
        time: "12:30 PM",
        items: [
          { id: "wed-l-0", name: "2 large chicken & cheese quesadillas", kcal: 540, protein: 50, carbs: 40, fat: 18 },
          { id: "wed-l-1", name: "Extra cheddar + sour cream + guacamole", kcal: 220, protein: 4, carbs: 8, fat: 12 },
          { id: "wed-l-2", name: "Side of kettle chips (1 oz)", kcal: 150, protein: 2, carbs: 15, fat: 8 },
          { id: "wed-l-3", name: "Banana", kcal: 70, protein: 12, carbs: 41, fat: 0 },
        ],
      },
      {
        meal: "Dinner",
        time: "7:30 PM",
        items: [
          { id: "wed-d-0", name: "10 oz rotisserie chicken", kcal: 420, protein: 58, carbs: 0, fat: 18 },
          { id: "wed-d-1", name: "1.5 cups mac & cheese (homemade)", kcal: 420, protein: 14, carbs: 55, fat: 14 },
          { id: "wed-d-2", name: "Baked sweet potato w/ butter", kcal: 180, protein: 3, carbs: 45, fat: 4 },
          { id: "wed-d-3", name: "12 oz whole milk", kcal: 90, protein: 3, carbs: 18, fat: 2 },
        ],
      },
    ],
  },
  {
    day: "Thursday",
    tag: "Double",
    tagSub: "Wrestling + weights",
    daily: { kcal: 3060, protein: 212, carbs: 306, fat: 112 },
    meals: [
      {
        meal: "Breakfast",
        time: "7:00 AM",
        items: [
          { id: "thu-b-0", name: "4 egg omelette w/ cheddar, mushrooms & onions", kcal: 380, protein: 28, carbs: 6, fat: 26 },
          { id: "thu-b-1", name: "4 slices French toast w/ maple syrup", kcal: 380, protein: 12, carbs: 58, fat: 8 },
          { id: "thu-b-2", name: "2 slices toast w/ peanut butter", kcal: 160, protein: 8, carbs: 18, fat: 4 },
          { id: "thu-b-3", name: "16 oz whole milk", kcal: 80, protein: 14, carbs: 20, fat: 0 },
        ],
      },
      {
        meal: "Lunch",
        time: "12:30 PM",
        items: [
          { id: "thu-l-0", name: "10 oz grilled shrimp w/ garlic butter", kcal: 380, protein: 56, carbs: 2, fat: 18 },
          { id: "thu-l-1", name: "1.5 cups quinoa", kcal: 320, protein: 12, carbs: 56, fat: 6 },
          { id: "thu-l-2", name: "Cucumbers & shredded carrots w/ ranch", kcal: 130, protein: 2, carbs: 10, fat: 10 },
          { id: "thu-l-3", name: "Large whole wheat pita", kcal: 150, protein: 4, carbs: 28, fat: 2 },
        ],
      },
      {
        meal: "Dinner",
        time: "7:30 PM",
        items: [
          { id: "thu-d-0", name: "10 oz lean ground turkey taco bowl", kcal: 420, protein: 58, carbs: 4, fat: 20 },
          { id: "thu-d-1", name: "1.5 cups rice w/ shredded cheddar", kcal: 380, protein: 12, carbs: 62, fat: 10 },
          { id: "thu-d-2", name: "Corn, diced avocado, sour cream", kcal: 180, protein: 4, carbs: 28, fat: 6 },
          { id: "thu-d-3", name: "Flour tortilla on the side", kcal: 100, protein: 2, carbs: 14, fat: 2 },
        ],
      },
    ],
  },
  {
    day: "Friday",
    tag: "Rest",
    tagSub: "Full recovery",
    daily: { kcal: 2680, protein: 170, carbs: 298, fat: 88 },
    meals: [
      {
        meal: "Breakfast",
        time: "8:30 AM",
        items: [
          { id: "fri-b-0", name: "French toast (4 slices) w/ maple syrup", kcal: 380, protein: 12, carbs: 58, fat: 8 },
          { id: "fri-b-1", name: "4 strips turkey bacon", kcal: 160, protein: 16, carbs: 2, fat: 10 },
          { id: "fri-b-2", name: "Fresh fruit bowl", kcal: 120, protein: 2, carbs: 28, fat: 0 },
          { id: "fri-b-3", name: "16 oz whole milk", kcal: 220, protein: 20, carbs: 12, fat: 12 },
        ],
      },
      {
        meal: "Lunch",
        time: "1:00 PM",
        items: [
          { id: "fri-l-0", name: "Large deli sub (turkey, ham, cheese, whole wheat)", kcal: 480, protein: 38, carbs: 52, fat: 16 },
          { id: "fri-l-1", name: "Side of kettle chips (1 oz)", kcal: 150, protein: 2, carbs: 15, fat: 8 },
          { id: "fri-l-2", name: "Apple + banana", kcal: 140, protein: 2, carbs: 28, fat: 0 },
          { id: "fri-l-3", name: "16 oz water or sports drink", kcal: 50, protein: 10, carbs: 1, fat: 0 },
        ],
      },
      {
        meal: "Dinner",
        time: "7:00 PM",
        items: [
          { id: "fri-d-0", name: "8 oz baked chicken breast w/ garlic butter", kcal: 360, protein: 56, carbs: 0, fat: 14 },
          { id: "fri-d-1", name: "Loaded baked potato (cheese, sour cream, butter)", kcal: 340, protein: 8, carbs: 46, fat: 16 },
          { id: "fri-d-2", name: "Corn on the cob", kcal: 120, protein: 3, carbs: 24, fat: 1 },
          { id: "fri-d-3", name: "2 slices sourdough w/ butter", kcal: 160, protein: 1, carbs: 32, fat: 3 },
        ],
      },
    ],
  },
  {
    day: "Saturday",
    tag: "Weights",
    tagSub: "Lift only",
    daily: { kcal: 2960, protein: 206, carbs: 316, fat: 96 },
    meals: [
      {
        meal: "Breakfast",
        time: "8:00 AM",
        items: [
          { id: "sat-b-0", name: "6 whole eggs scrambled w/ cheddar", kcal: 420, protein: 32, carbs: 4, fat: 30 },
          { id: "sat-b-1", name: "Bagel w/ cream cheese + sliced fruit", kcal: 400, protein: 16, carbs: 86, fat: 4 },
          { id: "sat-b-2", name: "16 oz whole milk", kcal: 140, protein: 12, carbs: 18, fat: 2 },
        ],
      },
      {
        meal: "Lunch",
        time: "1:00 PM",
        items: [
          { id: "sat-l-0", name: "8 oz grilled chicken breast", kcal: 280, protein: 53, carbs: 0, fat: 6 },
          { id: "sat-l-1", name: "1.5 cups brown rice", kcal: 290, protein: 7, carbs: 63, fat: 2 },
          { id: "sat-l-2", name: "Pineapple chunks (1 cup)", kcal: 100, protein: 1, carbs: 25, fat: 0 },
          { id: "sat-l-3", name: "12 oz chocolate milk (post-lift)", kcal: 250, protein: 7, carbs: 22, fat: 10 },
        ],
      },
      {
        meal: "Dinner",
        time: "7:00 PM",
        items: [
          { id: "sat-d-0", name: "10 oz ribeye or NY strip steak", kcal: 480, protein: 64, carbs: 0, fat: 30 },
          { id: "sat-d-1", name: "2 cups roasted potatoes w/ olive oil & garlic", kcal: 320, protein: 6, carbs: 56, fat: 8 },
          { id: "sat-d-2", name: "Dinner roll w/ butter", kcal: 160, protein: 4, carbs: 30, fat: 4 },
          { id: "sat-d-3", name: "12 oz whole milk", kcal: 120, protein: 4, carbs: 12, fat: 0 },
        ],
      },
    ],
  },
  {
    day: "Sunday",
    tag: "Weights",
    tagSub: "Lift only",
    daily: { kcal: 2820, protein: 192, carbs: 312, fat: 92 },
    meals: [
      {
        meal: "Breakfast",
        time: "9:00 AM",
        items: [
          { id: "sun-b-0", name: "Bagel w/ cream cheese + 4 strips turkey bacon", kcal: 420, protein: 24, carbs: 56, fat: 14 },
          { id: "sun-b-1", name: "4 scrambled eggs", kcal: 280, protein: 24, carbs: 2, fat: 16 },
          { id: "sun-b-2", name: "Fresh fruit cup", kcal: 100, protein: 2, carbs: 24, fat: 0 },
          { id: "sun-b-3", name: "16 oz orange juice", kcal: 120, protein: 8, carbs: 20, fat: 0 },
        ],
      },
      {
        meal: "Lunch",
        time: "1:30 PM",
        items: [
          { id: "sun-l-0", name: "Large burrito bowl (grilled steak, extra rice)", kcal: 520, protein: 48, carbs: 60, fat: 18 },
          { id: "sun-l-1", name: "Shredded cheddar, sour cream, guac, corn", kcal: 260, protein: 8, carbs: 20, fat: 12 },
          { id: "sun-l-2", name: "Tortilla chips on the side", kcal: 150, protein: 2, carbs: 18, fat: 6 },
          { id: "sun-l-3", name: "Sparkling water", kcal: 30, protein: 8, carbs: 8, fat: 0 },
        ],
      },
      {
        meal: "Dinner",
        time: "7:00 PM",
        items: [
          { id: "sun-d-0", name: "8 oz pork tenderloin w/ honey glaze", kcal: 360, protein: 52, carbs: 8, fat: 12 },
          { id: "sun-d-1", name: "1.5 cups white rice", kcal: 290, protein: 6, carbs: 63, fat: 1 },
          { id: "sun-d-2", name: "Canned corn w/ butter", kcal: 130, protein: 3, carbs: 23, fat: 3 },
          { id: "sun-d-3", name: "2 slices white bread w/ butter", kcal: 160, protein: 7, carbs: 10, fat: 10 },
        ],
      },
    ],
  },
];

const LIFTING_WEEK = {
  Monday: {
    type: "rest",
    label: "Rest Day",
    sub: "No lifting today",
    intensity: null,
    supersets: [],
    finisher: null,
  },
  Tuesday: {
    type: "push",
    label: "Push Day",
    sub: "High intensity",
    intensity: "High",
    supersets: [
      {
        id: "tue-ss-1",
        rounds: 4,
        rest: "75 sec",
        exercises: [
          { slot: "A", name: "Barbell Bench Press", sets: 4, reps: "6-8" },
          { slot: "B", name: "Weighted Tricep Dips", sets: 4, reps: "8-10" },
        ],
      },
      {
        id: "tue-ss-2",
        rounds: 4,
        rest: "75 sec",
        exercises: [
          { slot: "A", name: "Overhead Press", sets: 4, reps: "6-8" },
          { slot: "B", name: "Cable Chest Fly", sets: 4, reps: "10-12" },
        ],
      },
      {
        id: "tue-ss-3",
        rounds: 3,
        rest: "60 sec",
        exercises: [
          { slot: "A", name: "Incline DB Press", sets: 3, reps: "8-10" },
          { slot: "B", name: "Cable Tricep Pushdown", sets: 3, reps: "10-12" },
        ],
      },
      {
        id: "tue-ss-4",
        rounds: 3,
        rest: "60 sec",
        exercises: [
          { slot: "A", name: "DB Lateral Raise", sets: 3, reps: "12-15" },
          { slot: "B", name: "Skull Crushers", sets: 3, reps: "10-12" },
        ],
      },
    ],
    finisher: { name: "Sled Push", sets: 3, distance: "40 yards", rest: "90 sec" },
  },
  Wednesday: {
    type: "pull",
    label: "Pull Day",
    sub: "High intensity",
    intensity: "High",
    supersets: [
      {
        id: "wed-ss-1",
        rounds: 4,
        rest: "75 sec",
        exercises: [
          { slot: "A", name: "Chest-Supported T-Bar Row", sets: 4, reps: "6-8" },
          { slot: "B", name: "Rear Delt Fly", sets: 4, reps: "12-15" },
        ],
      },
      {
        id: "wed-ss-2",
        rounds: 4,
        rest: "75 sec",
        exercises: [
          { slot: "A", name: "Weighted Pull-Ups", sets: 4, reps: "6-8" },
          { slot: "B", name: "Hammer Curls", sets: 4, reps: "10-12" },
        ],
      },
      {
        id: "wed-ss-3",
        rounds: 3,
        rest: "60 sec",
        exercises: [
          { slot: "A", name: "Pendlay Row", sets: 3, reps: "8-10" },
          { slot: "B", name: "Reverse Curls", sets: 3, reps: "10-12" },
        ],
      },
      {
        id: "wed-ss-4",
        rounds: 3,
        rest: "60 sec",
        exercises: [
          { slot: "A", name: "Single-Arm DB Row", sets: 3, reps: "10-12" },
          { slot: "B", name: "Face Pulls", sets: 3, reps: "15-20" },
        ],
      },
    ],
    finisher: { name: "Farmer Carries", sets: 3, distance: "40 yards", rest: "60 sec" },
  },
  Thursday: {
    type: "legs",
    label: "Leg Day",
    sub: "High intensity",
    intensity: "High",
    supersets: [
      {
        id: "thu-ss-1",
        rounds: 4,
        rest: "90 sec",
        exercises: [
          { slot: "A", name: "Barbell Back Squat", sets: 4, reps: "5-6" },
          { slot: "B", name: "Box Jumps", sets: 4, reps: "6-8" },
        ],
      },
      {
        id: "thu-ss-2",
        rounds: 4,
        rest: "75 sec",
        exercises: [
          { slot: "A", name: "Romanian Deadlift", sets: 4, reps: "8-10" },
          { slot: "B", name: "Leg Curl", sets: 4, reps: "10-12" },
        ],
      },
      {
        id: "thu-ss-3",
        rounds: 3,
        rest: "75 sec",
        exercises: [
          { slot: "A", name: "Leg Press", sets: 3, reps: "10-12" },
          { slot: "B", name: "Walking Lunges", sets: 3, reps: "10-12" },
        ],
      },
      {
        id: "thu-ss-4",
        rounds: 3,
        rest: "60 sec",
        exercises: [
          { slot: "A", name: "Bulgarian Split Squat", sets: 3, reps: "10-12" },
          { slot: "B", name: "Standing Calf Raise", sets: 3, reps: "15-20" },
        ],
      },
    ],
    finisher: { name: "Sled Push", sets: 3, distance: "40 yards", rest: "90 sec" },
  },
  Friday: {
    type: "rest",
    label: "Rest Day",
    sub: "No lifting today",
    intensity: null,
    supersets: [],
    finisher: null,
  },
  Saturday: {
    type: "upper",
    label: "Upper Body",
    sub: "Moderate intensity",
    intensity: "Moderate",
    supersets: [
      {
        id: "sat-ss-1",
        rounds: 3,
        rest: "60 sec",
        exercises: [
          { slot: "A", name: "Incline DB Press", sets: 3, reps: "8-10" },
          { slot: "B", name: "Cable Row", sets: 3, reps: "10-12" },
        ],
      },
      {
        id: "sat-ss-2",
        rounds: 3,
        rest: "60 sec",
        exercises: [
          { slot: "A", name: "Pull-Ups", sets: 3, reps: "8-10" },
          { slot: "B", name: "DB Shoulder Press", sets: 3, reps: "10-12" },
        ],
      },
      {
        id: "sat-ss-3",
        rounds: 3,
        rest: "45 sec",
        exercises: [
          { slot: "A", name: "Cable Chest Fly", sets: 3, reps: "12-15" },
          { slot: "B", name: "Lateral Raises", sets: 3, reps: "12-15" },
        ],
      },
      {
        id: "sat-ss-4",
        rounds: 3,
        rest: "45 sec",
        exercises: [
          { slot: "A", name: "Hammer Curls", sets: 3, reps: "10-12" },
          { slot: "B", name: "Tricep Pushdown", sets: 3, reps: "10-12" },
        ],
      },
    ],
    finisher: null,
  },
  Sunday: {
    type: "lower",
    label: "Lower Body",
    sub: "Moderate intensity",
    intensity: "Moderate",
    supersets: [
      {
        id: "sun-ss-1",
        rounds: 3,
        rest: "75 sec",
        exercises: [
          { slot: "A", name: "Leg Press", sets: 3, reps: "10-12" },
          { slot: "B", name: "Leg Curl", sets: 3, reps: "10-12" },
        ],
      },
      {
        id: "sun-ss-2",
        rounds: 3,
        rest: "60 sec",
        exercises: [
          { slot: "A", name: "Bulgarian Split Squat", sets: 3, reps: "10-12" },
          { slot: "B", name: "Standing Calf Raise", sets: 3, reps: "15-20" },
        ],
      },
      {
        id: "sun-ss-3",
        rounds: 3,
        rest: "60 sec",
        exercises: [
          { slot: "A", name: "Walking Lunges", sets: 3, reps: "10-12" },
          { slot: "B", name: "Tibialis Raise", sets: 3, reps: "15-20" },
        ],
      },
    ],
    finisher: { name: "Sled Push", sets: 3, distance: "40 yards", rest: "90 sec" },
  },
};

function TodaysTargets({ targets, consumed, mealDay }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 30);
    return () => clearTimeout(t);
  }, []);

  const ringSize = 160;
  const strokeWidth = 12;
  const r = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const pct = targets.kcal ? Math.min(1, consumed.kcal / targets.kcal) : 0;
  const offset = circumference * (1 - (mounted ? pct : 0));
  const remaining = (targets.kcal ?? 0) - consumed.kcal;

  return (
    <div>
      <div style={styles.summaryCard}>
        <div style={styles.kcalBlock}>
          <span style={styles.kcalValue}>{targets.kcal?.toLocaleString()}</span>
          <span style={styles.kcalUnit}>kcal today</span>
        </div>
        {targets.is_training_day && (
          <p style={styles.deltaLine}>
            {targets.baseline_kcal?.toLocaleString()} baseline + {targets.adjustment_kcal?.toLocaleString()} for training
          </p>
        )}
        <div style={styles.reasonBox}>{targets.adjustment_reason}</div>
      </div>

      <div style={styles.macroRow}>
        <MacroCard label="Protein" consumed={consumed.protein} target={targets.protein_g} unit="g" />
        <MacroCard label="Carbs" consumed={consumed.carbs} target={targets.carbs_g} unit="g" />
        <MacroCard label="Fat" consumed={consumed.fat} target={targets.fat_g} unit="g" />
      </div>

      <div style={styles.trackerCard}>
        <div style={styles.ringWrap}>
          <svg width={ringSize} height={ringSize}>
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={r}
              fill="none"
              stroke="#EDEEF2"
              strokeWidth={strokeWidth}
            />
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={r}
              fill="none"
              stroke="#2563EB"
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              strokeLinecap="round"
              transform={`rotate(-90 ${ringSize / 2} ${ringSize / 2})`}
              style={{ transition: "stroke-dashoffset 700ms ease" }}
            />
          </svg>
          <div style={styles.ringCenter}>
            <span style={styles.ringConsumed}>{consumed.kcal.toLocaleString()}</span>
            <span style={styles.ringTarget}>/ {targets.kcal?.toLocaleString()} kcal</span>
            <span style={{ ...styles.ringRemaining, color: remaining > 0 ? "#059669" : "#DC2626" }}>
              {remaining.toLocaleString()} remaining
            </span>
          </div>
        </div>

        <div style={styles.breakdownList}>
          <BreakdownRow label="Protein" consumed={consumed.protein} target={targets.protein_g} />
          <BreakdownRow label="Carbs" consumed={consumed.carbs} target={targets.carbs_g} />
          <BreakdownRow label="Fat" consumed={consumed.fat} target={targets.fat_g} />
        </div>
      </div>

      <div style={styles.dailyMacroGrid}>
        <DailyMacroCell label="Planned kcal" value={mealDay.daily.kcal} />
        <DailyMacroCell label="Planned protein" value={`${mealDay.daily.protein}g`} />
        <DailyMacroCell label="Planned carbs" value={`${mealDay.daily.carbs}g`} />
        <DailyMacroCell label="Planned fat" value={`${mealDay.daily.fat}g`} />
      </div>
    </div>
  );
}

function MacroCard({ label, consumed, target, unit }) {
  const pct = target ? Math.min(1, consumed / target) : 0;
  return (
    <div style={styles.macroCard}>
      <span style={styles.macroLabel}>{label}</span>
      <span style={styles.macroValue}>
        {consumed}
        {unit} / {target}
        {unit}
      </span>
      <div style={styles.progressTrack}>
        <div style={{ ...styles.progressFill, width: `${pct * 100}%` }} />
      </div>
    </div>
  );
}

function BreakdownRow({ label, consumed, target }) {
  const pct = target ? Math.min(1, consumed / target) : 0;
  return (
    <div style={styles.breakdownRow}>
      <span style={styles.breakdownLabel}>{label}</span>
      <span style={styles.breakdownValue}>
        {consumed}g / {target}g
      </span>
      <div style={styles.progressTrack}>
        <div style={{ ...styles.progressFill, width: `${pct * 100}%` }} />
      </div>
    </div>
  );
}

function DailyMacroCell({ label, value }) {
  return (
    <div style={styles.dailyMacroCell}>
      <span style={styles.dailyMacroValue}>{value}</span>
      <span style={styles.dailyMacroLabel}>{label}</span>
    </div>
  );
}

function mealTotals(meal) {
  return meal.items.reduce(
    (acc, item) => ({
      kcal: acc.kcal + item.kcal,
      protein: acc.protein + item.protein,
      carbs: acc.carbs + item.carbs,
      fat: acc.fat + item.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

function MealPlanTab({ day, status, plan, onGenerate, checkedFoods, onToggleFood }) {
  if (status === "loading") {
    return (
      <div style={styles.mealPlaceholder}>
        <p>Generating your meal plan...</p>
      </div>
    );
  }

  if (!plan) {
    return (
      <div style={styles.mealPlaceholder}>
        <p>No meal plan generated yet for {day.day}.</p>
        <button style={styles.generateBtn} onClick={onGenerate}>
          Generate meal plan
        </button>
      </div>
    );
  }

  return (
    <div>
      <div style={styles.regenerateRow}>
        <button style={styles.regenerateBtn} onClick={onGenerate}>
          Regenerate
        </button>
      </div>
      <div style={styles.mealAccordionList}>
        {day.meals.map((meal) => (
          <MealAccordionCard
            key={meal.meal}
            meal={meal}
            checkedFoods={checkedFoods}
            onToggleFood={onToggleFood}
          />
        ))}
      </div>
    </div>
  );
}

function MealAccordionCard({ meal, checkedFoods, onToggleFood }) {
  const [open, setOpen] = useState(false);
  const totals = mealTotals(meal);

  return (
    <div style={styles.mealAccordion}>
      <button style={styles.mealAccordionHeader} onClick={() => setOpen((o) => !o)}>
        <div style={styles.mealAccordionInfo}>
          <span style={styles.mealAccordionName}>{meal.meal}</span>
          <span style={styles.mealAccordionTime}>{meal.time}</span>
        </div>
        <span style={styles.mealAccordionMacros}>
          {totals.kcal} kcal · {totals.protein}p / {totals.carbs}c / {totals.fat}f
        </span>
        <span style={{ ...styles.chevron, transform: open ? "rotate(180deg)" : "rotate(0deg)" }}>
          ▾
        </span>
      </button>
      {open && (
        <div style={styles.mealAccordionBody}>
          <div style={styles.mealItemsList}>
            {meal.items.map((item) => (
              <div key={item.id} style={styles.mealItem}>
                <FoodCheckbox
                  checked={checkedFoods.has(item.id)}
                  onChange={() => onToggleFood(item.id)}
                />
                <span style={styles.mealItemName}>{item.name}</span>
                <span style={styles.mealItemKcal}>{item.kcal} kcal</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function FoodCheckbox({ checked, onChange }) {
  return (
    <button
      type="button"
      onClick={onChange}
      style={{ ...styles.checkbox, ...(checked ? styles.checkboxChecked : {}) }}
      aria-pressed={checked}
    >
      {checked && (
        <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
          <path d="M1 4L3.5 6.5L9 1" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}

function LiftingPlanTab({ day, status, plan, onGenerate }) {
  const [weights, setWeights] = useState({});

  const setWeight = (key, value) => {
    setWeights((prev) => ({ ...prev, [key]: value }));
  };

  if (status === "loading") {
    return (
      <div style={styles.mealPlaceholder}>
        <p>Generating your lifting plan...</p>
      </div>
    );
  }

  if (!plan) {
    return (
      <div style={styles.mealPlaceholder}>
        <p>No lifting plan generated yet for {day.label}.</p>
        <button style={styles.generateBtn} onClick={onGenerate}>
          Generate lifting plan
        </button>
      </div>
    );
  }

  if (day.type === "rest") {
    return (
      <div>
        <div style={styles.regenerateRow}>
          <button style={styles.regenerateBtn} onClick={onGenerate}>
            Regenerate
          </button>
        </div>
        <div style={styles.restCard}>
          <span style={styles.restTitle}>Rest Day</span>
          <span style={styles.restSub}>No lifting scheduled — recover and refuel.</span>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={styles.regenerateRow}>
        <button style={styles.regenerateBtn} onClick={onGenerate}>
          Regenerate
        </button>
      </div>
      {day.supersets.map((superset, i) => (
        <SupersetCard
          key={superset.id}
          superset={superset}
          index={i}
          weights={weights}
          setWeight={setWeight}
        />
      ))}
      {day.finisher && <FinisherCard finisher={day.finisher} />}
    </div>
  );
}

function SupersetCard({ superset, index, weights, setWeight }) {
  return (
    <div style={styles.supersetBlock}>
      <div style={styles.supersetHeaderRow}>
        <span style={styles.supersetLabel}>Superset {index + 1}</span>
        <div style={styles.supersetDivider} />
        <span style={styles.supersetMeta}>{superset.rounds} rounds · {superset.rest} rest</span>
      </div>
      {superset.exercises.map((exercise) => {
        const key = `${superset.id}-${exercise.slot}`;
        return (
          <div key={key} style={styles.exerciseCard}>
            <div style={styles.exerciseRow}>
              <span style={styles.slotBadge}>{exercise.slot}</span>
              <div style={styles.exerciseInfo}>
                <span style={styles.exerciseName}>{exercise.name}</span>
                <span style={styles.exerciseSets}>{exercise.sets} sets × {exercise.reps}</span>
              </div>
              <div style={styles.weightInputWrap}>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={weights[key] ?? ""}
                  onChange={(e) => setWeight(key, e.target.value)}
                  style={styles.weightInput}
                />
                <span style={styles.weightUnit}>lbs</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function FinisherCard({ finisher }) {
  return (
    <div>
      <span style={styles.finisherLabel}>Finisher</span>
      <div style={styles.finisherCard}>
        <span style={styles.finisherName}>{finisher.name}</span>
        <div style={styles.finisherStats}>
          <FinisherStat label="Sets" value={finisher.sets} />
          <FinisherStat label="Distance" value={finisher.distance} />
          <FinisherStat label="Rest" value={finisher.rest} />
        </div>
      </div>
    </div>
  );
}

function FinisherStat({ label, value }) {
  return (
    <div style={styles.finisherStat}>
      <span style={styles.finisherStatValue}>{value}</span>
      <span style={styles.finisherStatLabel}>{label}</span>
    </div>
  );
}

const tabStyle = (active) => ({
  flex: 1,
  padding: "10px 0",
  border: "none",
  borderBottom: active ? "2px solid #2563EB" : "2px solid transparent",
  background: "transparent",
  color: active ? "#0F1117" : "#9CA3AF",
  fontWeight: active ? 600 : 500,
  fontSize: 14,
  cursor: "pointer",
  fontFamily: "inherit",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  transition: "all 120ms ease",
});

const styles = {
  shell: {
    minHeight: "100vh",
    background: "#F7F8FA",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: "48px 16px 32px",
    fontFamily: "'Inter', -apple-system, sans-serif",
  },
  card: {
    width: "100%",
    maxWidth: 560,
    background: "#FFFFFF",
    borderRadius: 16,
    border: "1px solid #EDEEF2",
    padding: "28px 28px 32px",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    gap: 16,
  },
  headerRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontSize: 22,
    fontWeight: 700,
    color: "#0F1117",
    margin: 0,
    letterSpacing: "-0.02em",
  },
  editBtn: {
    padding: "8px 14px",
    fontSize: 13,
    fontWeight: 500,
    border: "1px solid #DDDEE3",
    borderRadius: 8,
    background: "transparent",
    color: "#374151",
    cursor: "pointer",
    fontFamily: "inherit",
  },

  daySelector: {
    display: "flex",
    gap: 6,
  },

  mealDayHeaderRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  mealDayName: {
    fontSize: 16,
    fontWeight: 700,
    color: "#0F1117",
  },
  mealDayTagBadge: {
    fontSize: 12,
    fontWeight: 600,
    padding: "3px 10px",
    borderRadius: 999,
  },
  mealDaySub: {
    fontSize: 13,
    color: "#6B7280",
    margin: 0,
    marginTop: -6,
  },

  tabBar: {
    display: "flex",
    borderBottom: "1px solid #EDEEF2",
    marginTop: 4,
  },
  tabBadge: {
    fontSize: 11,
    fontWeight: 500,
    color: "#9CA3AF",
  },
  content: {
    marginTop: 8,
    display: "flex",
    flexDirection: "column",
    gap: 16,
  },

  /* Today's Targets */
  summaryCard: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    padding: "20px",
    background: "#F7F8FA",
    borderRadius: 12,
    border: "1px solid #EDEEF2",
  },
  kcalBlock: {
    display: "flex",
    alignItems: "baseline",
    gap: 8,
  },
  kcalValue: {
    fontSize: 32,
    fontWeight: 800,
    color: "#0F1117",
    letterSpacing: "-0.02em",
  },
  kcalUnit: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: 500,
  },
  deltaLine: {
    fontSize: 13,
    color: "#374151",
    margin: 0,
  },
  reasonBox: {
    fontSize: 13,
    color: "#4B5563",
    lineHeight: 1.6,
    margin: 0,
    paddingTop: 8,
    borderTop: "1px solid #EDEEF2",
  },

  macroRow: {
    display: "flex",
    gap: 10,
  },
  macroCard: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: 6,
    padding: "12px 14px",
    background: "#FFFFFF",
    border: "1px solid #EDEEF2",
    borderRadius: 10,
  },
  macroLabel: {
    fontSize: 12,
    fontWeight: 600,
    color: "#6B7280",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  },
  macroValue: {
    fontSize: 14,
    fontWeight: 700,
    color: "#0F1117",
  },
  progressTrack: {
    width: "100%",
    height: 6,
    background: "#EDEEF2",
    borderRadius: 999,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    background: "#2563EB",
    borderRadius: 999,
    transition: "width 700ms ease",
  },

  trackerCard: {
    display: "flex",
    alignItems: "center",
    gap: 24,
    padding: "20px",
    background: "#FFFFFF",
    border: "1px solid #EDEEF2",
    borderRadius: 12,
  },
  ringWrap: {
    position: "relative",
    width: 160,
    height: 160,
    flexShrink: 0,
  },
  ringCenter: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  ringConsumed: {
    fontSize: 26,
    fontWeight: 800,
    color: "#0F1117",
    letterSpacing: "-0.02em",
  },
  ringTarget: {
    fontSize: 12,
    color: "#9CA3AF",
    fontWeight: 500,
  },
  ringRemaining: {
    fontSize: 12,
    fontWeight: 600,
    marginTop: 4,
  },
  breakdownList: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: 12,
  },
  breakdownRow: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  breakdownLabel: {
    fontSize: 12,
    fontWeight: 600,
    color: "#6B7280",
  },
  breakdownValue: {
    fontSize: 13,
    fontWeight: 600,
    color: "#0F1117",
  },

  dailyMacroGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: 8,
  },
  dailyMacroCell: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 2,
    padding: "10px 4px",
    background: "#F7F8FA",
    border: "1px solid #EDEEF2",
    borderRadius: 10,
  },
  dailyMacroValue: {
    fontSize: 15,
    fontWeight: 700,
    color: "#0F1117",
  },
  dailyMacroLabel: {
    fontSize: 11,
    color: "#9CA3AF",
    fontWeight: 500,
    textAlign: "center",
  },

  /* Generate / placeholder */
  mealPlaceholder: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 14,
    padding: "40px 20px",
    color: "#6B7280",
    fontSize: 14,
    textAlign: "center",
  },
  generateBtn: {
    padding: "10px 24px",
    fontSize: 14,
    fontWeight: 600,
    border: "none",
    borderRadius: 8,
    background: "#2563EB",
    color: "#FFFFFF",
    cursor: "pointer",
    fontFamily: "inherit",
  },
  regenerateRow: {
    display: "flex",
    justifyContent: "flex-end",
    marginBottom: 4,
  },
  regenerateBtn: {
    padding: "4px 0",
    fontSize: 13,
    fontWeight: 600,
    border: "none",
    background: "transparent",
    color: "#2563EB",
    cursor: "pointer",
    fontFamily: "inherit",
  },

  /* Meal plan accordion */
  mealAccordionList: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  mealAccordion: {
    border: "1px solid #EDEEF2",
    borderRadius: 12,
    overflow: "hidden",
  },
  mealAccordionHeader: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "14px 16px",
    background: "#FFFFFF",
    border: "none",
    cursor: "pointer",
    fontFamily: "inherit",
    textAlign: "left",
  },
  mealAccordionInfo: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    flex: 1,
  },
  mealAccordionName: {
    fontSize: 14,
    fontWeight: 700,
    color: "#0F1117",
  },
  mealAccordionTime: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  mealAccordionMacros: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: 500,
    whiteSpace: "nowrap",
  },
  chevron: {
    fontSize: 12,
    color: "#9CA3AF",
    transition: "transform 150ms ease",
  },
  mealAccordionBody: {
    padding: "0 16px 14px",
    background: "#FFFFFF",
  },
  mealItemsList: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
    paddingTop: 4,
    borderTop: "1px solid #F3F4F6",
  },
  mealItem: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    paddingTop: 10,
  },
  mealItemName: {
    flex: 1,
    fontSize: 13,
    color: "#374151",
  },
  mealItemKcal: {
    fontSize: 12,
    color: "#9CA3AF",
    fontWeight: 500,
    whiteSpace: "nowrap",
  },

  /* Checkbox */
  checkbox: {
    width: 18,
    height: 18,
    minWidth: 18,
    borderRadius: 5,
    border: "1.5px solid #DDDEE3",
    background: "#FFFFFF",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    cursor: "pointer",
  },
  checkboxChecked: {
    background: "#2563EB",
    border: "1.5px solid #2563EB",
  },

  /* Lifting */
  restCard: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 6,
    padding: "40px 20px",
    background: "#F7F8FA",
    border: "1px solid #EDEEF2",
    borderRadius: 12,
    textAlign: "center",
  },
  restTitle: {
    fontSize: 16,
    fontWeight: 700,
    color: "#0F1117",
  },
  restSub: {
    fontSize: 13,
    color: "#6B7280",
  },
  supersetBlock: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    marginBottom: 14,
  },
  supersetHeaderRow: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    marginBottom: 2,
  },
  supersetLabel: {
    fontSize: 12,
    fontWeight: 700,
    color: "#2563EB",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    whiteSpace: "nowrap",
  },
  supersetDivider: {
    flex: 1,
    height: 1,
    background: "#EDEEF2",
  },
  supersetMeta: {
    fontSize: 12,
    color: "#9CA3AF",
    whiteSpace: "nowrap",
  },
  exerciseCard: {
    border: "1px solid #EDEEF2",
    borderRadius: 10,
    padding: "10px 14px",
  },
  exerciseRow: {
    display: "flex",
    alignItems: "center",
    gap: 12,
  },
  slotBadge: {
    width: 24,
    height: 24,
    minWidth: 24,
    borderRadius: 6,
    background: "#EFF6FF",
    color: "#1D4ED8",
    fontSize: 12,
    fontWeight: 700,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  exerciseInfo: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: 2,
  },
  exerciseName: {
    fontSize: 14,
    fontWeight: 600,
    color: "#0F1117",
  },
  exerciseSets: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  weightInputWrap: {
    display: "flex",
    alignItems: "center",
    gap: 6,
  },
  weightInput: {
    width: 56,
    padding: "6px 8px",
    fontSize: 13,
    border: "1px solid #DDDEE3",
    borderRadius: 6,
    background: "#FAFAFA",
    color: "#0F1117",
    outline: "none",
    fontFamily: "inherit",
    textAlign: "right",
  },
  weightUnit: {
    fontSize: 12,
    color: "#9CA3AF",
  },

  finisherLabel: {
    fontSize: 12,
    fontWeight: 700,
    color: "#D97706",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  },
  finisherCard: {
    marginTop: 6,
    display: "flex",
    alignItems: "center",
    gap: 16,
    padding: "14px 16px",
    background: "#FFFBEB",
    border: "1px solid #FDE68A",
    borderRadius: 10,
  },
  finisherName: {
    flex: 1,
    fontSize: 14,
    fontWeight: 700,
    color: "#92400E",
  },
  finisherStats: {
    display: "flex",
    gap: 16,
  },
  finisherStat: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 2,
  },
  finisherStatValue: {
    fontSize: 14,
    fontWeight: 700,
    color: "#92400E",
  },
  finisherStatLabel: {
    fontSize: 11,
    color: "#B45309",
  },
};
