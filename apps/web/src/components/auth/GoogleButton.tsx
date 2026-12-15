import { useState } from "react";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/arc/button/button";
import { supabase } from "../../lib/supabase";
import styles from "./auth.module.css";

export default function GoogleButton({ label }: { label: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const go = async () => {
    setError("");
    setBusy(true);
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <>
      <div className={styles.block}>
        <Button type="button" variant="secondary" size="lg" loading={busy} onClick={go}>
          {label}
        </Button>
      </div>
      {error && <p className={styles.error} role="alert"><CircleAlert size={16} aria-hidden />{error}</p>}
    </>
  );
}
