import EmptyState from "../components/common/EmptyState.jsx";

export default function AuthShellPage({ mode }) {
  const isSignIn = mode === "signin";
  return (
    <section className="utility-page auth-shell">
      <p className="eyebrow">Account</p>
      <h1>{isSignIn ? "Sign in" : "Registration"}</h1>
      <EmptyState
        title={isSignIn ? "Sign-in is not available yet" : "Registration is not available yet"}
        description="Account access is being prepared. No sign-in or registration has been activated."
      />
    </section>
  );
}
