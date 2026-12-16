import type { ReactNode } from "react";

interface Props {
  id: string;
  title: string;
  blurb?: string;
  intro?: ReactNode;
  children: ReactNode;
}

/** A card with a header strip (title + one line of context) over label/value rows. */
export default function SettingsSection({ id, title, blurb, intro, children }: Props) {
  return (
    <section id={id} className="settings-section pg-card">
      <header className="pg-card-head">
        <h2>{title}</h2>
        {blurb && <p className="muted">{blurb}</p>}
      </header>
      {intro}
      <div className="settings-card pg-card-body">{children}</div>
    </section>
  );
}
