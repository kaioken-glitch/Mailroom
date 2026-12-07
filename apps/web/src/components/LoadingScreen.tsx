export function LoadingScreen({ label = "Opening your Mailroom" }: { label?: string }) {
  return (
    <div className="loader" role="status" aria-live="polite">
      <div className="loader__stack">
        <svg className="loader__envelope" viewBox="0 0 96 80" aria-hidden="true">
          <rect className="env-back" x="4" y="20" width="88" height="56" rx="8" />
          <path className="env-flap" d="M4 20 L48 52 L92 20 Z" />
          <rect className="env-letter" x="16" y="24" width="64" height="40" rx="4" />
          <path
            className="env-front"
            d="M4 28 L48 56 L92 28 V68 a8 8 0 0 1 -8 8 H12 a8 8 0 0 1 -8 -8 Z"
          />
        </svg>
        <div className="loader__word">Mailroom</div>
        <div className="loader__dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <span className="sr-only">{label}</span>
      </div>
    </div>
  );
}