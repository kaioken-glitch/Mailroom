// Download buttons for the desktop app. Shows the visitor's OS first, the others as small links.
const REPO = "https://github.com/kaioken-glitch/Mailroom"; // GitHub "owner/repo". The repo must be public.
const BASE = `https://github.com/${REPO}/releases/latest/download`;

const FILES = {
  windows: { name: "Windows", file: "Mailroom-Setup.exe" },
  mac: { name: "macOS", file: "Mailroom.dmg" },
  linux: { name: "Linux", file: "Mailroom.AppImage" },
} as const;
type Os = keyof typeof FILES;

function detectOs(): Os {
  const ua = navigator.userAgent;
  if (/Mac/i.test(ua)) return "mac";
  if (/Linux|X11/i.test(ua)) return "linux";
  return "windows";
}

export default function DesktopDownload() {
  // Hidden inside the desktop app itself, and on phones
  if (import.meta.env.VITE_TARGET === "desktop") return null;
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) return null;

  const os = detectOs();
  const others = (Object.keys(FILES) as Os[]).filter((k) => k !== os);

  return (
    <div id="download" className="lp-download">
      <a className="lp-btn" href={`${BASE}/${FILES[os].file}`}>
        Download for {FILES[os].name}
      </a>
      <p>
        Also for{" "}
        {others.map((k, i) => (
          <span key={k}>
            {i > 0 && " · "}
            <a href={`${BASE}/${FILES[k].file}`}>{FILES[k].name}</a>
          </span>
        ))}
        . Not code-signed yet, so your system may ask you to confirm.
      </p>
    </div>
  );
}