import { Check } from "lucide-react";
import styles from "./PasswordStrength.module.css";

const rules = [
  { id: "length", label: "At least 8 characters", test: (p: string) => p.length >= 8 },
  { id: "case", label: "Upper and lowercase letters", test: (p: string) => /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { id: "number", label: "At least one number", test: (p: string) => /\d/.test(p) },
  { id: "symbol", label: "At least one symbol", test: (p: string) => /[^A-Za-z0-9]/.test(p) },
] as const;

const words = ["", "Weak", "Fair", "Good", "Strong"] as const;

/**
 * Four segments that fill as a password gets stronger, with the rules listed under them and ticked as they are met.
 * Only the first rule (8 characters) is required by the form; the rest are advice, so it never blocks a submit on its own.
 */
export default function PasswordStrength({ password }: { password: string }) {
  const met = rules.map((rule) => rule.test(password));
  const score = password ? met.filter(Boolean).length : 0;
  return (
    <div className={styles.root} data-score={score}>
      <div className={styles.head}>
        <div className={styles.meter} aria-hidden>
          {[1, 2, 3, 4].map((n) => <span key={n} className={styles.seg} data-on={score >= n || undefined} />)}
        </div>
        <span className={styles.word} aria-live="polite">{password ? words[score] : ""}</span>
      </div>
      <ul className={styles.list} aria-label="Password requirements">
        {rules.map((rule, i) => (
          <li key={rule.id} className={styles.rule} data-met={met[i] || undefined}>
            <span className={styles.tick} aria-hidden><Check size={11} strokeWidth={3} /></span>
            <span>{rule.label}<span className={styles.sr}>{met[i] ? ", done" : ", not yet"}</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
