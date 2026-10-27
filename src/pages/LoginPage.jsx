import { useState } from "react";
import LoginForm from "../components/LoginForm";
import RegisterForm from "../components/RegisterForm";
import "../App.css";

function LoginPage({ onLogin, onRegister, error }) {
  const [isRegistering, setIsRegistering] = useState(false);

  return (
    <main className="auth-page">
      <header className="auth-header">
        <h1 className="auth-brand">K.</h1>
        <p className="auth-tagline">More with less</p>
      </header>

      {isRegistering ? (
        <>
          <h2 className="auth-title">Create your account</h2>
          <RegisterForm onRegister={onRegister} />
          <p className="auth-switch">
            Already have an account?{" "}
            <button onClick={() => setIsRegistering(false)}>
              Log in
            </button>
          </p>
        </>
      ) : (
        <>
          <h2 className="auth-title">Welcome back</h2>
          <LoginForm onLogin={onLogin} error = {error} />
          <p className="auth-switch">
            Don't have an account?{" "}
            <button onClick={() => setIsRegistering(true)}>
              Sign up
            </button>
          </p>
        </>
      )}
    </main>
  );
}

export default LoginPage;
