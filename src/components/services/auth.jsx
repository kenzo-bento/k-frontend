const API_URL = "https://k-backend-9o80.onrender.com";

export async function login(username, password) {
  const formData = new URLSearchParams();

  formData.append("username", username);
  formData.append("password", password);

  const response = await fetch(`${API_URL}/user/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error("Invalid username or password");
  }

  return response.json();
}

export async function register(userData) {
  const response = await fetch(`${API_URL}/user/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: userData.username,
      email: userData.email,
      password: userData.password,
      timezone: userData.timezone,
    }),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.detail ?? `Registration failed: ${response.status}`
    );
  }

  return data;
}

export async function get_me({ token }) {
  const response = await fetch(`${API_URL}/user/me`, {
    method: "GET",
    headers: { "Authorization": `Bearer ${token}` },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(data?.detail ?? `Loading account failed: ${response.status}`);
    error.status = response.status;
    throw error;
  }

  return data;
}