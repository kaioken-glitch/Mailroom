import type { ReactNode } from "react";

interface Props {
  id: string;
  title: string;
  blurb?: string;
  intro?: ReactNode;
  children: ReactNode;
}

export default function SettingsSection({ id, title, blurb, intro, children }: Props) {
  return (
    <section id={id} className="settings-section">
      <h2>{title}</h2>
      {blurb && <p className="muted">{blurb}</p>}
      {intro}
      <div className="settings-card">{children}</div>
    </section>
  );
}