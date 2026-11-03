import { apiJson, jsonBody } from "../../lib/api";

export function sign_up({ profile }) {
  return apiJson(
    "/profile/onboarding",
    jsonBody("POST", {
      wake_time: profile.wake_time,
      sleep_time: profile.sleep_time,
      focus_time: profile.focus_time,
      focus_length: profile.focus_length,
      routine: profile.routine?.trim() || null,
    }),
    { failure: "Sign Up failed" }
  );
}

// Rejects with ``error.status``, so callers can tell "no profile yet" (404)
// apart from a real failure.
export function get_profile() {
  return apiJson("/profile/me", {}, { failure: "Getting profile failed" });
}

export function update_profile({ profile }) {
  return apiJson("/profile/me", jsonBody("PATCH", profile), { failure: "Profile Modification failed" });
}
