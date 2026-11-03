import { useState } from "react";
import { sign_up } from "../components/services/profile";
import AuthLayout from "../components/AuthLayout";
import RoutineFields, { RoutineNotes } from "../components/routine/RoutineFields";
import { Spinner } from "../components/ui/controls";

const DEFAULT_PROFILE = {
  wake_time: "07:00",
  sleep_time: "23:00",
  focus_time: "mornings",
  focus_length: 25,
  routine: "",
};

export default function OnboardingPage({ onComplete }) {
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  function change(field, value) {
    setProfile((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const data = await sign_up({ profile: { ...profile, focus_length: Number(profile.focus_length) } });
      onComplete?.(data);
    } catch (err) {
      setError(err.message || "Your routine couldn't be saved.");
      setIsLoading(false);
    }
  }

  return (
    <AuthLayout
      step={{ current: 1, total: 2 }}
      title="Set up your day"
      subtitle="K. plans around your natural rhythm, so the plan fits the way you actually work."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <RoutineFields profile={profile} onChange={change} idPrefix="onboarding" />
        <RoutineNotes value={profile.routine} onChange={(value) => change("routine", value)} id="onboarding-notes" />

        {error && (
          <p className="notice notice-error" role="alert">
            {error}
          </p>
        )}

        <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={isLoading}>
          {isLoading && <Spinner small />}
          {isLoading ? "Saving…" : "Continue"}
        </button>
      </form>
    </AuthLayout>
  );
}
