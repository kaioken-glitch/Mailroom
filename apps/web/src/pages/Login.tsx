import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/arc/button/button";
import { FormField } from "@/components/arc/form-field/form-field";
import AuthLayout from "../components/auth/AuthLayout";
import GoogleButton from "../components/auth/GoogleButton";
import styles from "../components/auth/auth.module.css";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../lib/supabase";
import { switchAccount } from "../lib/accounts";

const EMAIL = /^\S+@\S+\.\S+$/;

export default function Login() {
  const { user } = useAuth();
  const nav = useNavigate();
  const state = useLocation().state as { from?: string; email?: string; addAccount?: boolean; returnTo?: string } | null;
  const adding = !!state?.addAccount;
  const from = state?.from ?? "/";
  // Fill in what we already know
  const [email, setEmail] = useState(state?.email ?? "");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState({ email: false, password: false });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user && !adding) return <Navigate to={from} replace />;

  const emailError = touched.email && !EMAIL.test(email) ? "Enter a valid email address" : undefined;
  const passwordError = touched.password && !password ? "Enter your password" : undefined;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched({ email: true, password: true });
    setError("");
    if (!EMAIL.test(email) || !password) return;
    setBusy(true);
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
    <AuthLayout title={adding ? "Add an account" : "Welcome back"} subtitle={adding ? "Sign in to another Mailroom account. Your other accounts stay signed in." : "Sign in to your Mailroom."}>
      <GoogleButton label="Sign in with Google" />
      <p className={styles.divider}>or</p>
      <form className={styles.form} onSubmit={submit} noValidate>
        <FormField label="Personal email" error={emailError}>
          <input
            type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, email: true }))}
          />
        </FormField>
        <FormField label="Password" error={passwordError}>
          <input
            type="password" autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, password: true }))}
          />
        </FormField>
        <Link to="/forgot-password" state={{ email }} className={styles.forgot}>Forgot password?</Link>
        {error && <p className={styles.error} role="alert"><CircleAlert size={16} aria-hidden />{error}</p>}
        <div className={styles.block}>
          <Button type="submit" size="lg" loading={busy}>{busy ? "Signing in" : "Sign in"}</Button>
        </div>
      </form>
      {adding && (
        <p className={styles.foot}>
          <button
            type="button"
            className={styles.forgot}
            onClick={async () => {
              if (state?.returnTo) await switchAccount(state.returnTo).catch(() => undefined);
              nav("/", { replace: true });
            }}
          >
            Cancel and go back
          </button>
        </p>
      )}
      <p className={styles.foot}>
        New to Mailroom? <Link to="/signup">Create an account</Link>
      </p>
    </AuthLayout>
  );
}
