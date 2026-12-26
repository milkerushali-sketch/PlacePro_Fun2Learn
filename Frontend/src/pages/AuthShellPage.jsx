import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { getApiErrorMessage } from "../services/api.js";

export default function AuthShellPage({ mode = "signin" }) {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={location.state?.from || "/"} replace />;

  const isSignup = mode === "register";

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      if (isSignup) {
        if (password !== confirmPassword) {
          setError("Passwords do not match.");
          setSubmitting(false);
          return;
        }
        await register({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          confirmPassword,
        });
      } else {
        await login({ email: email.trim(), password });
      }
      navigate(location.state?.from || "/", { replace: true });
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-shell">
      <div className="auth-card">
        <p className="eyebrow">Fun2Learn by PlacePro</p>
        <h1>{isSignup ? "Create student account" : "Student sign-in"}</h1>
        <p className="auth-mode">
          {isSignup
            ? "Create your independent Fun2Learn account to save progress, assessments, coding work, and interview history."
            : "Sign in to access your roadmap progress, assessments, coding workspace, AI assistant, and analytics."}
        </p>

        {error && (
          <div className="request-error" role="alert">
            <p>{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          {isSignup && (
            <label>
              Full name
              <input
                type="text"
                name="fullName"
                autoComplete="name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                disabled={submitting}
                required
                minLength={2}
                maxLength={120}
              />
            </label>
          )}

          <label>
            Email address
            <input
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={submitting}
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={submitting}
              required
            />
            {isSignup && (
              <span className="auth-hint">Minimum 12 characters with upper/lowercase letters, a number, and a symbol.</span>
            )}
          </label>

          {isSignup && (
            <label>
              Confirm password
              <input
                type="password"
                name="confirmPassword"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                disabled={submitting}
                required
              />
            </label>
          )}

          <button type="submit" className="primary-button full-width" disabled={submitting}>
            {submitting
              ? (isSignup ? "Creating account…" : "Signing in…")
              : (isSignup ? "Create account" : "Sign in")}
          </button>
        </form>

        <p className="auth-switch">
          {isSignup ? (
            <>Already have an account? <Link to="/signin">Sign in</Link></>
          ) : (
            <>New to Fun2Learn? <Link to="/register">Create an account</Link></>
          )}
        </p>
      </div>
    </section>
  );
}
