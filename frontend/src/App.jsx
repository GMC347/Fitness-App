/**
 * App.jsx
 * -------
 * Root component. Decides which screen to show:
 *
 *   - No saved profile yet  → Onboarding
 *   - Profile exists        → Dashboard (with a way to open the WorkoutLogger)
 *
 * The profile is cached in localStorage so returning users skip onboarding.
 * (Phase 2 will move this to the backend via api.js's getProfile/saveProfile.)
 */

import { useState, useEffect } from "react";
import Onboarding from "./components/Onboarding.jsx";
import Dashboard from "./components/Dashboard.jsx";
import WorkoutLogger from "./components/WorkoutLogger.jsx";
import WeeklySummary from "./components/WeeklySummary.jsx";
import { saveProfile, getDailyTargets } from "./api.js";

const PROFILE_STORAGE_KEY = "fitnessApp.profile";

export default function App() {
  const [profile, setProfile] = useState(null);
  const [screen, setScreen] = useState("dashboard"); // "dashboard" | "logger" | "summary"
  const [loaded, setLoaded] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [targets, setTargets] = useState(null);
  const [targetsLoading, setTargetsLoading] = useState(false);

  // Load any previously saved profile on first render
  useEffect(() => {
    const stored = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (stored) {
      setProfile(JSON.parse(stored));
    }
    setLoaded(true);
  }, []);

  // Fetch today's adjusted targets once we have a profile with a backend id
  useEffect(() => {
    if (!profile?.id) return;

    let cancelled = false;
    setTargetsLoading(true);
    getDailyTargets(profile.id)
      .then((result) => {
        if (!cancelled) setTargets(result);
      })
      .catch((err) => {
        console.warn("Could not fetch daily targets:", err.message);
      })
      .finally(() => {
        if (!cancelled) setTargetsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [profile?.id]);

  const handleOnboardingComplete = async (newProfile) => {
    let savedProfile = newProfile;
    try {
      const saved = await saveProfile(newProfile);
      savedProfile = { ...newProfile, id: saved.id };
    } catch (err) {
      // Backend may not be running yet during early development —
      // the profile is still usable locally via localStorage.
      console.warn("Could not sync profile to backend:", err.message);
    }
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(savedProfile));
    setProfile(savedProfile);
    setEditingProfile(false);
  };

  if (!loaded) return null;

  if (!profile || editingProfile) {
    return (
      <Onboarding
        initialValues={profile}
        onComplete={handleOnboardingComplete}
        onCancel={() => setEditingProfile(false)}
      />
    );
  }

  if (screen === "logger") {
    return (
      <WorkoutLogger
        onDone={() => setScreen("dashboard")}
      />
    );
  }

  if (screen === "summary") {
    return (
      <WeeklySummary
        profile={profile}
        onClose={() => setScreen("dashboard")}
      />
    );
  }

  if (!profile.id) {
    return (
      <div style={styles.loadingShell}>
        <p style={styles.loadingText}>Couldn't reach the backend to load today's targets.</p>
      </div>
    );
  }

  if (targetsLoading || !targets) {
    return (
      <div style={styles.loadingShell}>
        <p style={styles.loadingText}>Loading today's targets...</p>
      </div>
    );
  }

  return (
    <Dashboard
      profile={profile}
      targets={targets}
      onEditProfile={() => setEditingProfile(true)}
      onViewSummary={() => setScreen("summary")}
    />
  );
}

const styles = {
  loadingShell: {
    minHeight: "100vh",
    background: "#F7F8FA",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "'Inter', -apple-system, sans-serif",
  },
  loadingText: {
    fontSize: 14,
    color: "#6B7280",
  },
};
