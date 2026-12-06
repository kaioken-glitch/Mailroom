import { useEffect, useRef } from "react";
import { ExternalLink, X } from "lucide-react";

export type PendingLink = {
  href: string;
  label: string;
};

type LinkCheckpointProps = {
  link: PendingLink;
  senderDomain: string | null;
  unverifiedSender: boolean;
  onClose: () => void;
};

function normalizedHost(host: string): string {
  return host.toLowerCase().replace(/^www\./, "");
}

function matchesDomain(host: string, domain: string): boolean {
  const normalizedHostName = normalizedHost(host);
  const normalizedDomain = normalizedHost(domain);
  return normalizedHostName === normalizedDomain || normalizedHostName.endsWith(`.${normalizedDomain}`);
}

function removeTrackingParameters(url: URL): boolean {
  const trackingKeys: string[] = [];
  url.searchParams.forEach((_value, key) => {
    if (/^utm_/i.test(key) || /^fbclid$/i.test(key)) trackingKeys.push(key);
  });
  trackingKeys.forEach((key) => url.searchParams.delete(key));
  return trackingKeys.length > 0;
}

export function LinkCheckpoint({ link, senderDomain, unverifiedSender, onClose }: LinkCheckpointProps) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  let destination: URL | null = null;
  try {
    const parsed = new URL(link.href);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") destination = parsed;
  } catch {
    // Invalid links are shown as text and cannot be opened.
  }

  const openUrl = destination ? new URL(destination.href) : null;
  const hasTrackingParameters = openUrl ? removeTrackingParameters(openUrl) : false;
  const host = destination?.hostname ?? null;

  const warnings: string[] = [];
  if (unverifiedSender) warnings.push("This sender hasn't been verified. Treat the link with extra care.");
  if (destination?.protocol === "http:") warnings.push("This link does not use a secure HTTPS connection.");
  if (host && senderDomain && !matchesDomain(host, senderDomain)) {
    warnings.push(`This link goes to ${host}, not the sender domain ${senderDomain}.`);
  }

  const mentionedDomain = link.label.match(/(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)/i)?.[1];
  if (host && mentionedDomain && !matchesDomain(host, mentionedDomain)) {
    warnings.push(`The link text mentions ${mentionedDomain}, but the address opens ${host}.`);
  }
  if (destination?.username || destination?.password) {
    warnings.push("This address contains hidden login details.");
  }

  useEffect(() => {
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButton.current?.focus();
    return () => previousFocus.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="link-checkpoint-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={`link-checkpoint${warnings.length ? " risky" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="link-checkpoint-title"
        aria-describedby="link-checkpoint-description"
      >
        <button
          ref={closeButton}
          type="button"
          className="link-checkpoint-close"
          aria-label="Close link check"
          onClick={onClose}
        >
          <X size={20} aria-hidden />
        </button>
        <h2 id="link-checkpoint-title">Check this link</h2>
        <p id="link-checkpoint-description">
          {host ? (
            <>
              Link address: <strong className="link-checkpoint-host">{host}</strong>
            </>
          ) : (
            "This link address is invalid and cannot be opened."
          )}
        </p>
        {destination && <p className="link-checkpoint-url">{openUrl?.href}</p>}
        {warnings.length > 0 && (
          <ul className="link-checkpoint-warnings" aria-label="Link warnings">
            {warnings.map((warning) => <li key={warning}>{warning}</li>)}
          </ul>
        )}
        <p className="muted">
          Redirect destinations aren't checked here. The link may lead to a different address.
          {hasTrackingParameters ? " Known tracking parameters will be removed when opening it." : ""}
        </p>
        <div className="link-checkpoint-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          {openUrl && (
            <a
              className="btn btn-primary"
              href={openUrl.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
            >
              Open link <ExternalLink size={16} aria-hidden />
            </a>
          )}
        </div>
      </section>
    </div>
  );
}
