import { useState } from "react";
import LoginPage from "./pages/LoginPage";
import InboxPage from "./pages/InboxPage";
import CalendarPage from "./pages/CalendarPage";
import Header from "./components/Header";
import { login, register } from "./components/services/auth";

function App() {
  const [token, setToken] = useState(null);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState("inbox")

  async function handleLogin(username, password) {
    try {
      setError("");

      const data = await login(username, password);
      setToken(data.access_token);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRegister(userData) {
    // Let RegisterForm surface the error itself, so rethrow it.
    await register(userData);
  }

  if (!token) {
    return (
      <LoginPage
        onLogin={handleLogin}
        onRegister={handleRegister}
        error={error}
      />
    );
  }

  return (
    <>
      <Header currentPage={currentPage} onNavigate={setCurrentPage} />

      {currentPage === "calendar" ? (
        <CalendarPage token={token} />
      ) : (
        <InboxPage token={token} />
      )}
    </>
  );
}

export default App;