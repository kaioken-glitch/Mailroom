import { useState } from "react";
import { supabase } from "../../lib/supabase";

export default function GoogleButton({ label }: { label: string }) {
  const [error, setError] = useState("");

  const go = async () => {
    setError("");
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (err) setError(err.message);
  };

  return (
    <>
      <button type="button" className="btn btn-ghost btn-block" onClick={go}>
        {label}
      </button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </>
  );
}