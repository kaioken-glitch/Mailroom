import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/arc/button/button";
import { FormField } from "@/components/arc/form-field/form-field";
import PasswordStrength from "../components/ui/PasswordStrength";
import AuthLayout from "../components/auth/AuthLayout";
import styles from "../components/auth/auth.module.css";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../lib/supabase";

const EMAIL = /^\S+@\S+\.\S+$/;

export default function Signup() {
  const { user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touched, setTouched] = useState({ email: false, password: false, confirm: false });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const touch = (k: keyof typeof touched) => () => setTouched((t) => ({ ...t, [k]: true }));
  const emailError = touched.email && !EMAIL.test(email) ? "Enter a valid email address" : undefined;
  const passwordError = touched.password && password.length < 8 ? "Use at least 8 characters" : undefined;
  const confirmError = touched.confirm && confirm !== password ? "The passwords don't match" : undefined;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched({ email: true, password: true, confirm: true });
    setError("");
    if (!EMAIL.test(email) || password.length < 8 || password !== confirm) return;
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
        <Link to="/login" className={styles.linkButton}>Back to sign in</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create your account" subtitle="Your Mailroom address comes next.">
      <form className={styles.form} onSubmit={submit} noValidate>
        <FormField label="Personal email" hint="Used to sign in and for security mail." error={emailError}>
          <input type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} inputMode="email"
            value={email} onChange={(e) => setEmail(e.target.value)} onBlur={touch("email")} />
        </FormField>
        <FormField label="Password" error={passwordError}>
          <input type="password" autoComplete="new-password"
            value={password} onChange={(e) => setPassword(e.target.value)} onBlur={touch("password")} />
        </FormField>
        <PasswordStrength password={password} />
        <FormField label="Confirm password" error={confirmError}>
          <input type="password" autoComplete="new-password"
            value={confirm} onChange={(e) => setConfirm(e.target.value)} onBlur={touch("confirm")} />
        </FormField>
        {error && <p className={styles.error} role="alert"><CircleAlert size={16} aria-hidden />{error}</p>}
        <div className={styles.block}>
          <Button type="submit" size="lg" loading={busy}>{busy ? "Creating account" : "Create account"}</Button>
        </div>
      </form>
      <p className={styles.foot}>
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  );
}
