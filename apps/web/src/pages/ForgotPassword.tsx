import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import AuthLayout from "../components/auth/AuthLayout";
import { supabase } from "../lib/supabase";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    setSent(true);
  };

  if (sent) {
    return (
      <AuthLayout title="Check your email" subtitle="If an account exists for that address, we sent a reset link.">
        <Link to="/login" className="btn btn-primary btn-block">Back to sign in</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Reset your password" subtitle="We'll email you a link.">
      <form className="auth-form" onSubmit={submit}>
        <label className="form-label">
          Personal email
          <input className="field" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Sending" : "Send reset link"}</button>
      </form>
      <p className="auth-foot"><Link to="/login" className="link">Back to sign in</Link></p>
    </AuthLayout>
  );
}