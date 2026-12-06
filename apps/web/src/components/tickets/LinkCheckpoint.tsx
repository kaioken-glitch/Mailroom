import { useEffect, useRef, useState } from "react";
import { ExternalLink, ShieldAlert, ShieldCheck, X } from "lucide-react";

const TRACKING = /^(utm_|fbclid$|gclid$|mc_eid$|mc_cid$|igshid$|_hsenc$|_hsmi$)/i;

export interface PendingLink {
  href: string;
  label: string;
}

function analyse(link: PendingLink, senderDomain: string | null, unverifiedSender: boolean) {
  let url: URL;
  try {
    url = new URL(link.href);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const warnings: string[] = [];

  if (url.protocol === "http:") warnings.push("This link isn’t encrypted (http), so others on the network could read or change what you send.");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) warnings.push("The link points to a raw IP address instead of a company website.");
  if (host.split(".").some((p) => p.startsWith("xn--"))) warnings.push("The address uses look-alike characters, a common trick in fake sites.");
  if (url.username || url.password) warnings.push("The link contains a username or password before the address, a common disguise.");

  // The visible text says one site but the link goes to another.
  const labelHost = link.label.trim().match(/^(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)/i)?.[1]?.toLowerCase();
  if (labelHost && labelHost !== host && !host.endsWith("." + labelHost)) {
    warnings.push(`The link text says ${labelHost}, but it actually goes to ${host}.`);
  }

  const matchesSender = !!senderDomain && (host === senderDomain || host.endsWith("." + senderDomain));
  if (unverifiedSender) warnings.push("We couldn’t confirm who sent this email. Don’t sign in or share codes or payment details on the next page.");

  // Remove tracking parameters before opening.
  const clean = new URL(url.toString());
  let removed = 0;
  for (const key of [...clean.searchParams.keys()]) {
    if (TRACKING.test(key)) {
      clean.searchParams.delete(key);
      removed++;
    }
  }
  return { host, warnings, matchesSender, clean: clean.toString(), removed };
}

export function LinkCheckpoint({
  link,
  senderDomain,
  unverifiedSender,
  onClose,
}: {
  link: PendingLink;
  senderDomain: string | null;
  unverifiedSender: boolean;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const openRef = useRef<HTMLButtonElement>(null);
  const info = analyse(link, senderDomain, unverifiedSender);

  useEffect(() => {
    openRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!info) {
    return (
      <div className="link-checkpoint-backdrop" onClick={onClose}>
        <div className="link-checkpoint" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
          <p>This link isn’t a valid web address, so it was not opened.</p>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
      </div>
    );
  }

  const risky = info.warnings.length > 0;
  const open = () => {
    window.open(info.clean, "_blank", "noopener,noreferrer");
    onClose();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(info.clean);
      setCopied(true);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="link-checkpoint-backdrop" onClick={onClose}>
      <div
        className={`link-checkpoint ${risky ? "risky" : "ok"}`}
        role="dialog"
        aria-modal="true"
        aria-label="Check this link before opening"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="link-checkpoint-close" onClick={onClose} aria-label="Close">
          <X size={18} aria-hidden />
        </button>
        <p className="eyebrow">LINK CHECK</p>
        <h2 className="link-checkpoint-host">
          {risky ? <ShieldAlert size={22} aria-hidden /> : <ShieldCheck size={22} aria-hidden />}
          <span>{info.host}</span>
        </h2>
        <p className="muted">
          {info.matchesSender ? "This address matches the sender’s website." : "This is where the link goes."}
        </p>
        <code className="link-checkpoint-url">{info.clean}</code>
        {info.removed > 0 && (
          <p className="muted">Removed {info.removed} tracking {info.removed === 1 ? "parameter" : "parameters"}.</p>
        )}
        {risky && (
          <ul className="link-checkpoint-warnings" role="alert">
            {info.warnings.map((w) => <li key={w}>{w}</li>)}
          </ul>
        )}
        <div className="link-checkpoint-actions">
          <button ref={openRef} className="btn primary" onClick={open}>
            <ExternalLink size={16} aria-hidden /> {risky ? "Open anyway" : "Open link"}
          </button>
          <button className="btn" onClick={copy}>{copied ? "Copied" : "Copy link"}</button>
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}