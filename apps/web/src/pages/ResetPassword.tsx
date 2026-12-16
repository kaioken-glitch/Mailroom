import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/arc/button/button";
import { FormField } from "@/components/arc/form-field/form-field";
import PasswordStrength from "../components/ui/PasswordStrength";
import AuthLayout from "../components/auth/AuthLayout";
import styles from "../components/auth/auth.module.css";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../lib/supabase";

export default function ResetPassword() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (loading) return <p className="muted center-screen">Loading</p>;
  if (!user) {
    return (
      <AuthLayout title="Link expired" subtitle="This reset link is no longer valid.">
        <Link to="/forgot-password" className={styles.linkButton}>Request a new link</Link>
      </AuthLayout>
    );
  }

  const passwordError = touched && password.length < 8 ? "Use at least 8 characters" : undefined;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setError("");
    if (password.length < 8) return;
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError(err.message);
    nav("/", { replace: true });
  };

  return (
    <AuthLayout title="Choose a new password">
      <form className={styles.form} onSubmit={submit} noValidate>
        <FormField label="New password" error={passwordError}>
          <input type="password" autoComplete="new-password"
            value={password} onChange={(e) => setPassword(e.target.value)} onBlur={() => setTouched(true)} />
        </FormField>
        <PasswordStrength password={password} />
        {error && <p className={styles.error} role="alert"><CircleAlert size={16} aria-hidden />{error}</p>}
        <div className={styles.block}>
          <Button type="submit" size="lg" loading={busy}>{busy ? "Saving" : "Save password"}</Button>
        </div>
      </form>
    </AuthLayout>
  );
}
