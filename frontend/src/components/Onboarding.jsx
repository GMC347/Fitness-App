/**
 * Onboarding.jsx
 * ---------------
 * Multi-step profile setup screen shown on first launch.
 * Collects everything engine.py needs to compute a baseline TDEE.
 *
 * Steps:
 *   1. Biological basics  — sex, age
 *   2. Body metrics       — height, weight
 *   3. Goal               — lose / maintain / gain + goal weight
 *   4. Activity level     — baseline activity outside of logged training
 *
 * The live calorie preview updates after step 2 onwards so the user
 * sees their number building in real time.
 *
 * Props:
 *   onComplete(profile) — called with the finished profile object
 *                         when the user submits. Parent stores it
 *                         and navigates to the dashboard.
 *   initialValues       — optional existing profile object. When provided,
 *                         the component opens in "edit mode": all fields are
 *                         pre-filled, the step 0 header reads "Edit your
 *                         profile", and the final step shows "Save changes".
 *   onCancel            — optional. Called when the user clicks "Cancel" in
 *                         edit mode, returning to the dashboard without saving.
 */

import { useState, useEffect } from "react";

// ─── Mifflin-St Jeor BMR + TDEE (mirrors engine.py exactly) ────────────────
function calcBMR({ sex, age, weightKg, heightCm }) {
  if (!age || !weightKg || !heightCm) return null;
  let bmr = 10 * weightKg + 6.25 * heightCm - 5 * age;
  bmr += sex === "male" ? 5 : -161;
  return bmr;
}

const ACTIVITY_MULTIPLIERS = {
  0: 1.2, // self-tracking mode — starts sedentary, adjusts weekly based on logged activity
  1: 1.2,
  2: 1.375,
  3: 1.55,
  4: 1.725,
  5: 1.9,
};

const GOAL_OFFSETS = {
  lose: -400,
  maintain: 0,
  gain: 300,
};

function calcTDEE(profile) {
  const bmr = calcBMR(profile);
  if (!bmr) return null;
  const multiplier = ACTIVITY_MULTIPLIERS[profile.activityLevel] ?? 1.375;
  const goalDelta = GOAL_OFFSETS[profile.goal] ?? 0;
  return Math.round(bmr * multiplier + goalDelta);
}

function calcMacros(tdee, weightKg) {
  if (!tdee || !weightKg) return null;
  const protein = Math.round(2.0 * weightKg);
  const fat = Math.round((tdee * 0.25) / 9);
  const carbs = Math.round((tdee - protein * 4 - fat * 9) / 4);
  return { protein, carbs, fat };
}

// ─── Tiny helpers ────────────────────────────────────────────────────────────
const lbsToKg = (lbs) => lbs * 0.453592;
const inToCm  = (inches) => inches * 2.54;
const kgToLbs = (kg) => kg / 0.453592;
const cmToIn  = (cm) => cm / 2.54;
const ftIn    = (totalInches) => ({
  ft: Math.floor(totalInches / 12),
  in: totalInches % 12,
});

// ─── Step definitions ────────────────────────────────────────────────────────
const STEPS = ["Basics", "Body", "Goal", "Lifestyle"];

// ─── Main component ───────────────────────────────────────────────────────────
export default function Onboarding({ onComplete, initialValues, onCancel }) {
  const [step, setStep] = useState(0);

  // All profile fields in one flat object.
  // When editing an existing profile, pre-fill from initialValues
  // (converting back from metric to the imperial units used by the form).
  const [profile, setProfile] = useState(() => {
    if (initialValues) {
      return {
        sex: initialValues.sex,
        age: String(initialValues.age),
        heightIn: Math.round(cmToIn(initialValues.heightCm)),
        weightLbs: String(Math.round(kgToLbs(initialValues.weightKg))),
        goal: initialValues.goal,
        goalWeightLbs: String(Math.round(kgToLbs(initialValues.goalWeightKg))),
        activityLevel: initialValues.activityLevel,
        trainingDaysPerWeek: initialValues.trainingDaysPerWeek ?? 4,
        experienceLevel: initialValues.experienceLevel ?? "intermediate",
      };
    }
    return {
      sex: "male",
      age: "",
      // stored internally in metric; displayed in imperial
      heightIn: "",   // total inches
      weightLbs: "",
      goal: "gain",
      goalWeightLbs: "",
      activityLevel: 2,
      trainingDaysPerWeek: 4,
      experienceLevel: "intermediate",
    };
  });

  // Derived metric values for the engine
  const weightKg    = profile.weightLbs ? lbsToKg(parseFloat(profile.weightLbs)) : null;
  const heightCm    = profile.heightIn  ? inToCm(parseFloat(profile.heightIn))   : null;

  const engineProfile = {
    sex:           profile.sex,
    age:           parseFloat(profile.age) || null,
    weightKg,
    heightCm,
    goal:          profile.goal,
    activityLevel: profile.activityLevel,
  };

  const tdee   = calcTDEE(engineProfile);
  const macros = tdee && weightKg ? calcMacros(tdee, weightKg) : null;

  const set = (key, val) => setProfile((p) => ({ ...p, [key]: val }));

  // Validation per step — prevents advancing with empty required fields
  const canAdvance = () => {
    if (step === 0) return profile.sex && profile.age >= 13 && profile.age <= 100;
    if (step === 1) return profile.heightIn >= 48 && profile.weightLbs >= 80;
    if (step === 2) return profile.goal && profile.goalWeightLbs >= 80;
    if (step === 3) return profile.activityLevel >= 0;
    return true;
  };

  const advance = () => {
    if (!canAdvance()) return;
    if (step < STEPS.length - 1) {
      setStep((s) => s + 1);
    } else {
      // Build the final profile object to hand off to the parent
      onComplete?.({
        sex:                 profile.sex,
        age:                 parseInt(profile.age),
        weightKg:            Math.round(weightKg * 10) / 10,
        heightCm:            Math.round(heightCm * 10) / 10,
        goal:                profile.goal,
        goalWeightKg:        Math.round(lbsToKg(parseFloat(profile.goalWeightLbs)) * 10) / 10,
        activityLevel:       profile.activityLevel,
        trainingDaysPerWeek: profile.trainingDaysPerWeek,
        experienceLevel:     profile.experienceLevel,
        baselineTdee:        tdee,
      });
    }
  };

  // Height display: split total inches into ft + in
  const hDisp = ftIn(parseInt(profile.heightIn) || 0);

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={styles.shell}>
      {/* ── Progress bar ── */}
      <div style={styles.progressRow}>
        {STEPS.map((label, i) => (
          <div key={label} style={styles.stepItem}>
            <div style={{
              ...styles.stepDot,
              background: i <= step ? "#2563EB" : "#DDDEE3",
            }} />
            <span style={{
              ...styles.stepLabel,
              color: i === step ? "#0F1117" : "#9499A5",
              fontWeight: i === step ? 600 : 400,
            }}>{label}</span>
          </div>
        ))}
      </div>
      <div style={styles.progressTrack}>
        <div style={{
          ...styles.progressFill,
          width: `${((step + 1) / STEPS.length) * 100}%`,
        }} />
      </div>

      {/* ── Card ── */}
      <div style={styles.card}>

        {/* ── Step 0: Basics ── */}
        {step === 0 && (
          <StepWrapper title={initialValues ? "Edit your profile" : "Let's start with the basics."}
            subtitle="These feed directly into your calorie formula.">
            <Label>Biological sex</Label>
            <div style={styles.segRow}>
              {["male", "female"].map((s) => (
                <button key={s} onClick={() => set("sex", s)}
                  style={segStyle(profile.sex === s)}>
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </button>
              ))}
            </div>

            <Label>Age</Label>
            <div style={styles.inputRow}>
              <input
                type="number" min="13" max="100"
                placeholder="e.g. 19"
                value={profile.age}
                onChange={(e) => set("age", e.target.value)}
                style={styles.input}
              />
              <span style={styles.unit}>years</span>
            </div>
          </StepWrapper>
        )}

        {/* ── Step 1: Body metrics ── */}
        {step === 1 && (
          <StepWrapper title="Your current body metrics."
            subtitle="Used to estimate how many calories your body burns at rest.">
            <Label>Height</Label>
            <div style={{ display: "flex", gap: 10 }}>
              <div style={styles.inputRow}>
                <input
                  type="number" min="3" max="8"
                  placeholder="5"
                  value={hDisp.ft || ""}
                  onChange={(e) => {
                    const ft = parseInt(e.target.value) || 0;
                    set("heightIn", ft * 12 + (hDisp.in || 0));
                  }}
                  style={{ ...styles.input, width: 64 }}
                />
                <span style={styles.unit}>ft</span>
              </div>
              <div style={styles.inputRow}>
                <input
                  type="number" min="0" max="11"
                  placeholder="11"
                  value={hDisp.in || ""}
                  onChange={(e) => {
                    const inches = parseInt(e.target.value) || 0;
                    set("heightIn", (hDisp.ft || 0) * 12 + inches);
                  }}
                  style={{ ...styles.input, width: 64 }}
                />
                <span style={styles.unit}>in</span>
              </div>
            </div>

            <Label>Current weight</Label>
            <div style={styles.inputRow}>
              <input
                type="number" min="80" max="500"
                placeholder="e.g. 185"
                value={profile.weightLbs}
                onChange={(e) => set("weightLbs", e.target.value)}
                style={styles.input}
              />
              <span style={styles.unit}>lbs</span>
            </div>

            {/* Live preview appears as soon as both fields are filled */}
            {tdee && (
              <CaloriePreview tdee={tdee} macros={macros} label="Estimated rest day baseline" />
            )}
          </StepWrapper>
        )}

        {/* ── Step 2: Goal ── */}
        {step === 2 && (
          <StepWrapper title="What's your current goal?"
            subtitle="This shifts your daily baseline up or down. You can change it anytime.">
            <Label>Goal</Label>
            <div style={styles.segRow}>
              {[
                { val: "lose",     label: "Lose weight",  sub: "−400 kcal/day" },
                { val: "maintain", label: "Maintain",     sub: "±0 kcal/day"   },
                { val: "gain",     label: "Build muscle", sub: "+300 kcal/day" },
              ].map(({ val, label, sub }) => (
                <button key={val} onClick={() => set("goal", val)}
                  style={{ ...segStyle(profile.goal === val), flex: 1, flexDirection: "column", gap: 2 }}>
                  <span>{label}</span>
                  <span style={{ fontSize: 11, opacity: 0.65 }}>{sub}</span>
                </button>
              ))}
            </div>

            <Label>Goal weight</Label>
            <div style={styles.inputRow}>
              <input
                type="number" min="80" max="500"
                placeholder="e.g. 200"
                value={profile.goalWeightLbs}
                onChange={(e) => set("goalWeightLbs", e.target.value)}
                style={styles.input}
              />
              <span style={styles.unit}>lbs</span>
            </div>

            {tdee && (
              <CaloriePreview tdee={tdee} macros={macros}
                label={`Adjusted for "${profile.goal}" goal`} />
            )}
          </StepWrapper>
        )}

        {/* ── Step 3: Lifestyle / activity ── */}
        {step === 3 && (
          <StepWrapper title="How active are you day-to-day?"
            subtitle="Don't count your workouts here — just your general lifestyle outside of training sessions.">
            <Label>Daily activity level</Label>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {[
                { level: 0, label: "Self-tracking",     desc: "Start at sedentary — activity level updates automatically as you log exercise" },
                { level: 1, label: "Sedentary",         desc: "Desk job, minimal movement"          },
                { level: 2, label: "Lightly active",    desc: "Some walking, casual daily activity" },
                { level: 3, label: "Moderately active", desc: "On your feet often, physical classes"},
                { level: 4, label: "Very active",       desc: "Manual labour or constant movement"  },
                { level: 5, label: "Extra active",      desc: "Physical job + hard daily training"  },
              ].map(({ level, label, desc }) => (
                <button key={level}
                  onClick={() => set("activityLevel", level)}
                  style={activityStyle(profile.activityLevel === level)}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{
                      width: 8, height: 8, borderRadius: "50%",
                      background: profile.activityLevel === level ? "#2563EB" : "#C5C7CF",
                      flexShrink: 0,
                    }} />
                    <div style={{ textAlign: "left" }}>
                      <div style={{ fontWeight: 600, fontSize: 14, color: "#0F1117" }}>{label}</div>
                      <div style={{ fontSize: 12, color: "#6B7280", marginTop: 1 }}>{desc}</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {profile.activityLevel === 0 && (
              <div style={styles.selfTrackingInfo}>
                Your baseline starts at sedentary (1.2×). Each week, your logged activity is
                reviewed and your multiplier adjusts automatically. You don't need to estimate
                your activity level manually.
              </div>
            )}

            <Label>Training days per week</Label>
            <div style={styles.segRow}>
              {[2, 3, 4, 5, 6].map((days) => (
                <button key={days} onClick={() => set("trainingDaysPerWeek", days)}
                  style={segStyle(profile.trainingDaysPerWeek === days)}>
                  {days}
                </button>
              ))}
            </div>

            <Label>Lifting experience</Label>
            <div style={styles.segRow}>
              {["beginner", "intermediate", "advanced"].map((level) => (
                <button key={level} onClick={() => set("experienceLevel", level)}
                  style={segStyle(profile.experienceLevel === level)}>
                  {level.charAt(0).toUpperCase() + level.slice(1)}
                </button>
              ))}
            </div>

            {tdee && (
              <CaloriePreview tdee={tdee} macros={macros} label="Your rest day target" final />
            )}
          </StepWrapper>
        )}

        {/* ── Navigation ── */}
        <div style={styles.navRow}>
          {initialValues && (
            <button onClick={onCancel} style={styles.backBtn}>
              Cancel
            </button>
          )}
          {step > 0 && (
            <button onClick={() => setStep((s) => s - 1)} style={styles.backBtn}>
              Back
            </button>
          )}
          <button
            onClick={advance}
            disabled={!canAdvance()}
            style={{ ...styles.nextBtn, opacity: canAdvance() ? 1 : 0.4 }}>
            {step < STEPS.length - 1 ? "Continue" : initialValues ? "Save changes" : "Get started"}
          </button>
        </div>
      </div>

      {/* ── Fine print ── */}
      <p style={styles.footnote}>
        Estimates use the Mifflin–St Jeor equation — the most validated formula
        for healthy adults. You can update any of this from your profile later.
      </p>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StepWrapper({ title, subtitle, children }) {
  return (
    <div>
      <h2 style={styles.stepTitle}>{title}</h2>
      <p style={styles.stepSub}>{subtitle}</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: 24 }}>
        {children}
      </div>
    </div>
  );
}

function Label({ children }) {
  return <span style={styles.fieldLabel}>{children}</span>;
}

function CaloriePreview({ tdee, macros, label, final = false }) {
  return (
    <div style={{ ...styles.previewBox, borderColor: final ? "#2563EB" : "#DDDEE3" }}>
      <span style={styles.previewLabel}>{label}</span>
      <div style={styles.previewKcal}>
        {tdee?.toLocaleString()}
        <span style={styles.previewUnit}> kcal / day</span>
      </div>
      {macros && (
        <div style={styles.macroRow}>
          <MacroPill color="#2563EB" label="Protein" value={`${macros.protein}g`} />
          <MacroPill color="#059669" label="Carbs"   value={`${macros.carbs}g`}  />
          <MacroPill color="#D97706" label="Fat"     value={`${macros.fat}g`}    />
        </div>
      )}
    </div>
  );
}

function MacroPill({ color, label, value }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <div style={{ width: 8, height: 8, borderRadius: 2, background: color }} />
      <span style={{ fontSize: 12, color: "#6B7280" }}>{label}</span>
      <span style={{ fontSize: 12, fontWeight: 600, color: "#0F1117" }}>{value}</span>
    </div>
  );
}

// ─── Style helpers ────────────────────────────────────────────────────────────

const segStyle = (active) => ({
  flex: 1,
  padding: "10px 14px",
  border: active ? "1.5px solid #2563EB" : "1px solid #DDDEE3",
  borderRadius: 8,
  background: active ? "#EFF6FF" : "#FFFFFF",
  color: active ? "#1D4ED8" : "#374151",
  fontWeight: active ? 600 : 400,
  fontSize: 14,
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  transition: "all 0.15s ease",
});

const activityStyle = (active) => ({
  padding: "12px 14px",
  border: active ? "1.5px solid #2563EB" : "1px solid #EDEEF2",
  borderRadius: 10,
  background: active ? "#EFF6FF" : "#FAFAFA",
  cursor: "pointer",
  transition: "all 0.15s ease",
  textAlign: "left",
});

// ─── Static styles ────────────────────────────────────────────────────────────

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
  progressRow: {
    display: "flex",
    gap: 32,
    marginBottom: 10,
  },
  stepItem: {
    display: "flex",
    alignItems: "center",
    gap: 7,
  },
  stepDot: {
    width: 8,
    height: 8,
    borderRadius: "50%",
    transition: "background 0.2s",
  },
  stepLabel: {
    fontSize: 12,
    letterSpacing: "0.02em",
    transition: "color 0.2s",
  },
  progressTrack: {
    width: "100%",
    maxWidth: 480,
    height: 2,
    background: "#DDDEE3",
    borderRadius: 2,
    marginBottom: 36,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    background: "#2563EB",
    borderRadius: 2,
    transition: "width 0.3s ease",
  },
  card: {
    width: "100%",
    maxWidth: 480,
    background: "#FFFFFF",
    borderRadius: 16,
    border: "1px solid #EDEEF2",
    padding: "32px 28px 24px",
    boxSizing: "border-box",
  },
  stepTitle: {
    fontSize: 22,
    fontWeight: 700,
    color: "#0F1117",
    margin: 0,
    lineHeight: 1.3,
    letterSpacing: "-0.02em",
  },
  stepSub: {
    fontSize: 14,
    color: "#6B7280",
    margin: "8px 0 0",
    lineHeight: 1.6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: 600,
    color: "#374151",
    letterSpacing: "0.01em",
    textTransform: "uppercase",
  },
  segRow: {
    display: "flex",
    gap: 8,
  },
  inputRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
  },
  input: {
    width: 120,
    padding: "10px 12px",
    fontSize: 16,
    border: "1px solid #DDDEE3",
    borderRadius: 8,
    background: "#FAFAFA",
    color: "#0F1117",
    outline: "none",
    fontFamily: "inherit",
  },
  unit: {
    fontSize: 13,
    color: "#9499A5",
  },
  selfTrackingInfo: {
    marginTop: 4,
    padding: "12px 14px",
    background: "#EFF6FF",
    border: "1px solid #BFDBFE",
    borderRadius: 10,
    color: "#1D4ED8",
    fontSize: 13,
    lineHeight: 1.5,
  },
  previewBox: {
    marginTop: 8,
    padding: "16px 18px",
    background: "#F7F8FA",
    border: "1.5px solid",
    borderRadius: 12,
    transition: "border-color 0.3s",
  },
  previewLabel: {
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: "#9499A5",
  },
  previewKcal: {
    fontSize: 32,
    fontWeight: 700,
    color: "#0F1117",
    letterSpacing: "-0.03em",
    margin: "4px 0 10px",
    fontVariantNumeric: "tabular-nums",
  },
  previewUnit: {
    fontSize: 16,
    fontWeight: 400,
    color: "#6B7280",
  },
  macroRow: {
    display: "flex",
    gap: 16,
    flexWrap: "wrap",
  },
  navRow: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 28,
    paddingTop: 20,
    borderTop: "1px solid #EDEEF2",
  },
  backBtn: {
    padding: "10px 20px",
    fontSize: 14,
    fontWeight: 500,
    border: "1px solid #DDDEE3",
    borderRadius: 8,
    background: "transparent",
    color: "#374151",
    cursor: "pointer",
    fontFamily: "inherit",
  },
  nextBtn: {
    padding: "10px 24px",
    fontSize: 14,
    fontWeight: 600,
    border: "none",
    borderRadius: 8,
    background: "#2563EB",
    color: "#FFFFFF",
    cursor: "pointer",
    fontFamily: "inherit",
    transition: "opacity 0.15s",
  },
  footnote: {
    marginTop: 20,
    fontSize: 12,
    color: "#9499A5",
    textAlign: "center",
    maxWidth: 400,
    lineHeight: 1.6,
  },
};