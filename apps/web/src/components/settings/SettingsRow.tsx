import type { ReactNode } from "react";

interface Props {
  title: string;
  hint?: string;
  disabled?: boolean;
  stack?: boolean;
  children: ReactNode;
}

export default function SettingRow({ title, hint, disabled, stack, children }: Props) {
  return (
    <div className={`setting ${disabled ? "disabled" : ""} ${stack ? "stack" : ""}`}>
      <div className="setting-text">
        <strong>{title}</strong>
        {hint && <p className="muted">{hint}</p>}
      </div>
      <div className="setting-control">{children}</div>
    </div>
  );
}