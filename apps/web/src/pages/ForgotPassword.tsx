import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/arc/button/button";
import { FormField } from "@/components/arc/form-field/form-field";
import AuthLayout from "../components/auth/AuthLayout";
import styles from "../components/auth/auth.module.css";
import { supabase } from "../lib/supabase";

const EMAIL = /^\S+@\S+\.\S+$/;

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const emailError = touched && !EMAIL.test(email) ? "Enter a valid email address" : undefined;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!EMAIL.test(email)) return;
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
        <Link to="/login" className={styles.linkButton}>Back to sign in</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Reset your password" subtitle="We'll email you a link.">
      <form className={styles.form} onSubmit={submit} noValidate>
        <FormField label="Personal email" error={emailError}>
          <input type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} inputMode="email"
            value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched(true)} />
        </FormField>
        <div className={styles.block}>
          <Button type="submit" size="lg" loading={busy}>{busy ? "Sending" : "Send reset link"}</Button>
        </div>
      </form>
      <p className={styles.foot}><Link to="/login">Back to sign in</Link></p>
    </AuthLayout>
  );
}
