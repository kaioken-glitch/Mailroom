import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../components/auth/AuthLayout";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../lib/supabase";
import GoogleButton from "../components/auth/GoogleButton";

export default function Login() {
  const { user } = useAuth();
  const nav = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/";
  const [email, setEmail] = useState("");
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
          <input className="field" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="form-label">
          Password
          <input className="field" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Signing in" : "Sign in"}</button>
      </form>
      <p className="auth-foot">
        <Link to="/forgot-password" className="link">Forgot password?</Link>
        {" "}or{" "}
        <Link to="/signup" className="link">create an account</Link>
      </p>
    </AuthLayout>
  );
}