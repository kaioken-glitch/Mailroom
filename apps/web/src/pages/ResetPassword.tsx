import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../components/auth/AuthLayout";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../lib/supabase";

export default function ResetPassword() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (loading) return <p className="muted center-screen">Loading</p>;
  if (!user) {
    return (
      <AuthLayout title="Link expired" subtitle="This reset link is no longer valid.">
        <Link to="/forgot-password" className="btn btn-primary btn-block">Request a new link</Link>
      </AuthLayout>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setError("Use at least 8 characters for your password.");
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError(err.message);
    nav("/", { replace: true });
  };

  return (
    <AuthLayout title="Choose a new password">
      <form className="auth-form" onSubmit={submit}>
        <label className="form-label">
          New password
          <input className="field" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Saving" : "Save password"}</button>
      </form>
    </AuthLayout>
  );
}