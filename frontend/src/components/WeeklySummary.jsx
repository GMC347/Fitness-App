import { useState, useEffect } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { getWeightHistory } from "../api.js";

const PLACEHOLDER_WEIGHT_DATA = [
  { date: "Mon", weight: 185 },
  { date: "Tue", weight: 185.5 },
  { date: "Wed", weight: 184.8 },
  { date: "Thu", weight: 185.2 },
  { date: "Fri", weight: 185.8 },
  { date: "Sat", weight: 186 },
  { date: "Sun", weight: 185.5 },
];

export default function WeeklySummary({ profile, onClose }) {
  const [weightData, setWeightData] = useState(PLACEHOLDER_WEIGHT_DATA);

  useEffect(() => {
    if (!profile?.id) return;
    getWeightHistory(profile.id)
      .then((entries) => {
        if (entries.length > 0) {
          setWeightData(entries.map((entry) => ({ date: entry.date, weight: entry.weight_lbs })));
        }
      })
      .catch((err) => console.error("Failed to load weight history:", err));
  }, [profile?.id]);

  return (
    <div style={styles.shell}>
      <div style={styles.card}>
        <div style={styles.headerRow}>
          <h2 style={styles.title}>Weekly Summary</h2>
          <button style={styles.closeBtn} onClick={onClose}>
            Close
          </button>
        </div>

        <div style={styles.statGrid}>
          <StatCard label="Days on target" value="5/7" color="#2563EB" />
          <StatCard label="Avg protein" value="171g" color="#2563EB" />
          <StatCard label="Total workouts" value="5" color="#2563EB" />
          <StatCard label="Weight change" value="+1.2 lbs" color="#059669" />
        </div>

        <div>
          <span style={styles.chartLabel}>Bodyweight this week</span>
          <div style={styles.chartWrap}>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={weightData}>
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "#9CA3AF" }} axisLine={false} tickLine={false} domain={["auto", "auto"]} />
                <Tooltip />
                <Line type="monotone" dataKey="weight" stroke="#2563EB" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, color }) {
  return (
    <div style={styles.statCard}>
      <span style={styles.statLabel}>{label}</span>
      <span style={{ ...styles.statValue, color }}>{value}</span>
    </div>
  );
}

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
  closeBtn: {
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
  statGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 12,
  },
  statCard: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    padding: "16px",
    borderRadius: 12,
    border: "1px solid #EDEEF2",
    background: "#F9FAFB",
  },
  statLabel: {
    fontSize: 11,
    fontWeight: 600,
    color: "#9CA3AF",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
  },
  statValue: {
    fontSize: 24,
    fontWeight: 700,
  },
  chartLabel: {
    fontSize: 11,
    fontWeight: 600,
    color: "#9CA3AF",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
  },
  chartWrap: {
    marginTop: 8,
  },
};
