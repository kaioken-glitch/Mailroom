import type { ReactNode } from "react";

interface Props {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export default function AuthLayout({ title, subtitle, children }: Props) {
  return (
    <main className="auth">
      <div className="auth-card">
        {/* swap in the same logo markup you use in TopNav */}
        <span className="brand">Mailroom</span>
        <div>
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
        {children}
      </div>
    </main>
  );
}