import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { getApiErrorMessage } from "../services/api.js";

export default function AuthShellPage({ mode }) {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  return (
    <section className="auth-shell">
      <div className="auth-card">
        <p className="eyebrow">Fun2Learn</p>
        <h1>{mode === "signin" ? "Student sign-in" : "Student registration"}</h1>
        {mode === "signin" ? (
          <>
            <p className="auth-mode">Development demo authentication</p>
            {error && <div className="request-error" role="alert"><p>{error}</p></div>}
            <form onSubmit={async (event) => {
              event.preventDefault();
              if (submitting) return;
              setSubmitting(true);
              setError("");
              try {
                await login({ email: email.trim(), password });
                navigate(location.state?.from || "/", { replace: true });
              } catch (requestError) {
                setError(getApiErrorMessage(requestError));
              } finally {
                setSubmitting(false);
              }
            }} noValidate>
              <label>
                Email address
                <input type="email" name="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={submitting} required />
              </label>
              <label>
                Password
                <input type="password" name="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} disabled={submitting} required />
              </label>
              <button type="submit" className="primary-button full-width" disabled={submitting}>
                {submitting ? "Signing in…" : "Sign in"}
              </button>
            </form>
          </>
        ) : (
          <div className="request-error" role="status">
            <p>Student registration is disabled. Use the demo account configured for this environment.</p>
          </div>
        )}
        <p className="auth-switch"><Link to="/signin">Student sign-in</Link></p>
      </div>
    </section>
  );
}
