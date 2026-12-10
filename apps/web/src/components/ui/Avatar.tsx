import { useState, type CSSProperties } from "react";
import { useCompanyAvatar } from "../../lib/companyAvatars";
import { domainFor, logoUrl } from "../../lib/logo";

// A fixed set of hues so every company keeps the same colour everywhere it appears.
const HUES = [20, 55, 95, 150, 200, 250, 295, 340];

function hueOf(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length];
}

interface Props {
  name: string;
  size?: number;
  /** Company domain. Looked up from the name when omitted. */
  domain?: string | null;
}

/** Shows the picture the user uploaded, else the company's logo when it loads, else the coloured letter tile. */
export default function Avatar({ name, size = 36, domain }: Props) {
  const custom = useCompanyAvatar(name, domain);
  const src = logoUrl(domain ?? domainFor(name));
  const [state, setState] = useState<"loading" | "ok" | "failed">("loading");
  const style = { width: size, height: size, "--hue": hueOf(name), fontSize: size * 0.42 } as CSSProperties;

  if (custom) {
    return (
      <span className="avatar has-logo" style={style} aria-hidden>
        {name[0]}
        <img className="avatar-img avatar-custom" src={custom} alt="" decoding="async" />
      </span>
    );
  }

  return (
    <span className={`avatar ${state === "ok" ? "has-logo" : ""}`} style={style} aria-hidden>
      {name[0]}
      {src && state !== "failed" && (
        <img
          className="avatar-img"
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={(e) => setState(e.currentTarget.naturalWidth > 16 ? "ok" : "failed")}
          onError={() => setState("failed")}
        />
      )}
    </span>
  );
}