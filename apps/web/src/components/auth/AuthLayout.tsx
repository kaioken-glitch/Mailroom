import type { ReactNode } from "react";
import { Inbox, ShieldCheck, Sparkles } from "lucide-react";
import Brand from "../layout/Brand";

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
    <main className="auth">
      <aside className="auth-aside" aria-hidden>
        <Brand />
        <h2>Support and updates, finally in one place.</h2>
        <ul>
          {points.map(({ icon: Icon, text }) => (
            <li key={text}><Icon size={18} /> {text}</li>
          ))}
        </ul>
      </aside>
      <div className="auth-main">
        <div className="auth-card">
          <span className="auth-brand"><Brand /></span>
          <div className="auth-title">
            <h1>{title}</h1>
            {subtitle && <p className="muted">{subtitle}</p>}
          </div>
          {children}
        </div>
      </div>
    </main>
  );
}
