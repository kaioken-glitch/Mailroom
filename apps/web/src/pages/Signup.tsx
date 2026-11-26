import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import AuthLayout from "../components/auth/AuthLayout";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../lib/supabase";

export default function Signup() {
  const { user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Use at least 8 characters for your password.");
    if (password !== confirm) return setError("The passwords don't match.");
    setBusy(true);
    const { data, error: err } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/login` },
    });
    setBusy(false);
    if (err) return setError(err.message);
    if (!data.session) setSent(true);
  };

  if (sent) {
    return (
      <AuthLayout title="Check your email" subtitle={`We sent a confirmation link to ${email}. Open it to finish creating your account.`}>
        <Link to="/login" className="btn btn-primary btn-block">Back to sign in</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create your account" subtitle="Your Mailroom address comes next.">
      <form className="auth-form" onSubmit={submit}>
        <label className="form-label">
          Personal email
          <input className="field" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <span className="muted">Used to sign in and for security mail.</span>
        </label>
        <label className="form-label">
          Password
          <input className="field" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <span className="muted">At least 8 characters.</span>
        </label>
        <label className="form-label">
          Confirm password
          <input className="field" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Creating account" : "Create account"}</button>
      </form>
      <p className="auth-foot">
        Already have an account? <Link to="/login" className="link">Sign in</Link>
      </p>
    </AuthLayout>
  );
}