import { useState } from "react";
import LoginForm from "../components/LoginForm";
import RegisterForm from "../components/RegisterForm";
import AuthLayout from "../components/AuthLayout";

function LoginPage({ onLogin, onRegister, error }) {
  const [isRegistering, setIsRegistering] = useState(false);

  if (isRegistering) {
    return (
      <AuthLayout
        title="Create your account"
        subtitle="Tell K. what you need to do. It plans the week around you."
        footer={
          <>
            Already have an account?{" "}
            <button type="button" className="link-button" onClick={() => setIsRegistering(false)}>
              Sign in
            </button>
          </>
        }
      >
        <RegisterForm onRegister={onRegister} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to see your plan."
      footer={
        <>
          New to K.?{" "}
          <button type="button" className="link-button" onClick={() => setIsRegistering(true)}>
            Create an account
          </button>
        </>
      }
    >
      <LoginForm onLogin={onLogin} error={error} />
    </AuthLayout>
  );
}

export default LoginPage;
