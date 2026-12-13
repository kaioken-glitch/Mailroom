import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../components/auth/AuthLayout";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../lib/supabase";
import GoogleButton from "../components/auth/GoogleButton";
import "../styles/polish.css";

export default function Login() {
  const { user } = useAuth();
  const nav = useNavigate();
  const state = useLocation().state as { from?: string; email?: string } | null;
  const from = state?.from ?? "/";
  // Fill in what we already know
  const [email, setEmail] = useState(state?.email ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (!err) return nav(from, { replace: true });
    setError(
      err.message.toLowerCase().includes("not confirmed")
        ? "Confirm your email first. Check your inbox for the link."
        : "Incorrect email or password.",
    );
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your Mailroom.">
      <GoogleButton label="Sign in with Google" />
      <p className="divider"><span>or</span></p>
      <form className="auth-form" onSubmit={submit}>
        <label className="form-label">
          Personal email
          <input className="field" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <div className="form-label">
          <label htmlFor="password">Password</label>
          <input id="password" className="field" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <Link to="/forgot-password" state={{ email }} className="link pw-forgot">Forgot password?</Link>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Signing in" : "Sign in"}</button>
      </form>
      <p className="auth-foot">
        New to Mailroom? <Link to="/signup" className="link">Create an account</Link>
      </p>
    </AuthLayout>
  );
}