const API_URL = "https://k-backend-9o80.onrender.com";

export async function sign_up({ profile, token }){
    const response = await fetch(`${API_URL}/profile/onboarding`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization" : `Bearer ${token}`,
    },
    body: JSON.stringify({
        wake_time: profile.wake_time,
        sleep_time: profile.sleep_time,
        focus_time: profile.focus_time,
        focus_length: profile.focus_length,
        routine: profile.routine?.trim() || null,
    }),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.detail ?? `Sign Up failed: ${response.status}`
    );
  }

  return data;
}

export async function get_profile({ token }){
    const response = await fetch(`${API_URL}/profile/me`, {
        method: "GET",
        headers: {"Authorization" : `Bearer ${token}`,}
    });

    const data = await response.json().catch(()=> null);
    if (!response.ok) {
    const error = new Error(
      data?.detail ?? `Getting profile failed: ${response.status}`
    );
    // Callers use the status to tell "no profile yet" (404) apart
    // from a real failure.
    error.status = response.status;
    throw error;
  }

  return data;
}

export async function update_profile({ profile, token }){
    const response = await fetch(`${API_URL}/profile/me`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "Authorization" : `Bearer ${token}`,
    },
    body: JSON.stringify(profile),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.detail ?? `Profile Modification failed: ${response.status}`
    );
  }

  return data;
}