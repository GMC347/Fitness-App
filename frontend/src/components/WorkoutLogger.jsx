/**
 * WorkoutLogger.jsx
 * -----------------
 * Log today's training session. Maps directly onto engine.py's
 * WorkoutType / IntensityLevel enums so the payload can be sent
 * straight to the backend via api.js's logWorkout.
 *
 * Props:
 *   onDone — called after a successful submit (or "skip"), returns to Dashboard
 */

import { useState } from "react";
import { logWorkout } from "../api.js";

const WORKOUT_TYPES = [
  { value: "rest", label: "Rest day" },
  { value: "upper_light", label: "Upper body — light" },
  { value: "upper_moderate", label: "Upper body — moderate" },
  { value: "lower_light", label: "Lower body — light" },
  { value: "lower_heavy", label: "Lower body — heavy" },
  { value: "full_body", label: "Full body" },
  { value: "conditioning", label: "Conditioning / cardio" },
  { value: "sport_practice", label: "Sport practice" },
];

const INTENSITY_LEVELS = [
  { value: "low", label: "Low" },
  { value: "moderate", label: "Moderate" },
  { value: "high", label: "High" },
];

export default function WorkoutLogger({ onDone }) {
  const [workoutType, setWorkoutType] = useState("upper_moderate");
  const [intensity, setIntensity] = useState("moderate");
  const [durationMin, setDurationMin] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const isRest = workoutType === "rest";

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await logWorkout({
        workout_type: workoutType,
        intensity,
        duration_min: durationMin ? parseInt(durationMin) : null,
        notes,
      });
      onDone?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={styles.shell}>
      <div style={styles.card}>
        <h2 style={styles.title}>Log today's workout</h2>
        <p style={styles.subtitle}>
          This adjusts today's calorie and macro targets.
        </p>

        <Label>Workout type</Label>
        <select
          value={workoutType}
          onChange={(e) => setWorkoutType(e.target.value)}
          style={styles.select}
        >
          {WORKOUT_TYPES.map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>

        {!isRest && (
          <>
            <Label>Intensity</Label>
            <div style={styles.segRow}>
              {INTENSITY_LEVELS.map(({ value, label }) => (
                <button
                  key={value}
                  onClick={() => setIntensity(value)}
                  style={segStyle(intensity === value)}
                >
                  {label}
                </button>
              ))}
            </div>

            <Label>Duration (minutes, optional)</Label>
            <input
              type="number"
              min="0"
              placeholder="e.g. 60"
              value={durationMin}
              onChange={(e) => setDurationMin(e.target.value)}
              style={styles.input}
            />

            <Label>Notes (optional)</Label>
            <textarea
              placeholder="Anything worth remembering about today's session"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              style={styles.textarea}
            />
          </>
        )}

        {error && <p style={styles.error}>Couldn't save: {error}</p>}

        <div style={styles.navRow}>
          <button onClick={onDone} style={styles.backBtn}>Cancel</button>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            style={{ ...styles.submitBtn, opacity: submitting ? 0.6 : 1 }}
          >
            {submitting ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Label({ children }) {
  return <span style={styles.fieldLabel}>{children}</span>;
}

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
    maxWidth: 480,
    background: "#FFFFFF",
    borderRadius: 16,
    border: "1px solid #EDEEF2",
    padding: "32px 28px 24px",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    gap: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: 700,
    color: "#0F1117",
    margin: 0,
    letterSpacing: "-0.02em",
  },
  subtitle: {
    fontSize: 14,
    color: "#6B7280",
    margin: 0,
    lineHeight: 1.6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: 600,
    color: "#374151",
    letterSpacing: "0.01em",
    textTransform: "uppercase",
  },
  select: {
    padding: "10px 12px",
    fontSize: 14,
    border: "1px solid #DDDEE3",
    borderRadius: 8,
    background: "#FAFAFA",
    color: "#0F1117",
    outline: "none",
    fontFamily: "inherit",
  },
  segRow: {
    display: "flex",
    gap: 8,
  },
  input: {
    padding: "10px 12px",
    fontSize: 14,
    border: "1px solid #DDDEE3",
    borderRadius: 8,
    background: "#FAFAFA",
    color: "#0F1117",
    outline: "none",
    fontFamily: "inherit",
  },
  textarea: {
    padding: "10px 12px",
    fontSize: 14,
    border: "1px solid #DDDEE3",
    borderRadius: 8,
    background: "#FAFAFA",
    color: "#0F1117",
    outline: "none",
    fontFamily: "inherit",
    minHeight: 70,
    resize: "vertical",
  },
  error: {
    fontSize: 13,
    color: "#DC2626",
    margin: 0,
  },
  navRow: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 8,
    paddingTop: 16,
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
  submitBtn: {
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
};
