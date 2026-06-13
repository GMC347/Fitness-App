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
import { saveProfile } from "./api.js";

const PROFILE_STORAGE_KEY = "fitnessApp.profile";

export default function App() {
  const [profile, setProfile] = useState(null);
  const [screen, setScreen] = useState("dashboard"); // "dashboard" | "logger"
  const [loaded, setLoaded] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);

  // Load any previously saved profile on first render
  useEffect(() => {
    const stored = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (stored) {
      setProfile(JSON.parse(stored));
    }
    setLoaded(true);
  }, []);

  const handleOnboardingComplete = async (newProfile) => {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(newProfile));
    setProfile(newProfile);
    setEditingProfile(false);
    try {
      await saveProfile(newProfile);
    } catch (err) {
      // Backend may not be running yet during early development —
      // the profile is still usable locally via localStorage.
      console.warn("Could not sync profile to backend:", err.message);
    }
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

  // Mock targets for now — Phase 1 will replace this with a call to
  // getDailyTargets() once the FastAPI backend is wired up.
  const mockTargets = {
    kcal: 3428,
    protein_g: 168,
    carbs_g: 468,
    fat_g: 98,
    baseline_kcal: 2878,
    adjustment_kcal: 550,
    adjustment_reason: "Training day — heavy lower body session (compound lifts) at high intensity. Targets increased by 550 kcal above your 2,878 kcal baseline. Extra calories weighted toward carbohydrates to support performance and glycogen replenishment.",
    is_training_day: true,
  };

  return (
    <Dashboard
      profile={profile}
      targets={mockTargets}
      onEditProfile={() => setEditingProfile(true)}
    />
  );
}
