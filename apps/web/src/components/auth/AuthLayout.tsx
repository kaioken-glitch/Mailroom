import type { ReactNode } from "react";
import { Inbox, ShieldCheck, Sparkles } from "lucide-react";
import Brand from "../layout/Brand";
import styles from "./auth.module.css";

interface Props {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

const points = [
  { icon: Inbox, text: "One inbox for every company's support and updates" },
  { icon: Sparkles, text: "Smart replies that know where each ticket stands" },
  { icon: ShieldCheck, text: "Tracking pixels blocked, security mail never missed" },
];

export default function AuthLayout({ title, subtitle, children }: Props) {
  return (
    <main className={styles.auth}>
      <aside className={styles.aside} aria-hidden>
        <Brand />
        <div className={styles.asideBody}>
          <h2>Support and updates, finally in one place.</h2>
          <ul className={styles.points}>
            {points.map(({ icon: Icon, text }) => (
              <li key={text}><Icon size={20} /> {text}</li>
            ))}
          </ul>
        </div>
        <span />
      </aside>
      <div className={styles.main}>
        <div className={styles.card}>
          <span className={styles.mobileBrand}><Brand /></span>
          <div className={styles.title}>
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {children}
        </div>
      </div>
    </main>
  );
}
