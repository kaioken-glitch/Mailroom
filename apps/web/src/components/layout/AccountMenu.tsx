import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { Building2, LogOut, Plus, Search, Settings } from "lucide-react";
import AccountList, { AccountFace } from "../account/AccountList";
import { useAuth } from "../../hooks/useAuth";
import { useAccounts } from "../../hooks/useAccounts";
import { leaveForAddAccount, signOutActive, switchAccount } from "../../lib/accounts";
import { SETTINGS_EVENT, loadSettings, schemeOf, setScheme, type Scheme } from "../../lib/settings";
import { displayName } from "../../lib/user";

/** Account switcher: search, accounts (keys 1 to 5), add, then shortcuts, theme and sign out. A bottom sheet on phones. */
export default function AccountMenu({ showName = false }: { showName?: boolean }) {
  const { user } = useAuth();
  const { accounts, activeId } = useAccounts();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const trigger = useRef<HTMLButtonElement>(null);
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const [query, setQuery] = useState("");
  const [scheme, setLocal] = useState<Scheme>(() => schemeOf(loadSettings().theme));

  useEffect(() => {
    const sync = () => setLocal(schemeOf(loadSettings().theme));
    window.addEventListener(SETTINGS_EVENT, sync);
    return () => window.removeEventListener(SETTINGS_EVENT, sync);
  }, []);
  useEffect(() => setPlace(null), [pathname]);

  if (!user) return null;
  const name = displayName(user);
  const shown = accounts.filter((a) => `${a.name} ${a.email}`.toLowerCase().includes(query.toLowerCase()));

  const close = () => { setPlace(null); trigger.current?.focus(); };
  const toggle = () => {
    if (place) return close();
    const r = trigger.current!.getBoundingClientRect();
    const left = Math.max(12, Math.min(showName ? r.left : r.right - 288, window.innerWidth - 300));
    setQuery("");
    setPlace(r.top > window.innerHeight / 2 ? { left, bottom: window.innerHeight - r.top + 8 } : { left, top: r.bottom + 8 });
  };
  const switchTo = (id: string) => {
    close();
    if (id !== activeId) switchAccount(id).then(() => nav("/")).catch(() => nav("/settings#accounts"));
  };
  const addAccount = async () => {
    nav("/login", { state: { addAccount: true, returnTo: user.id } });
    await leaveForAddAccount();
  };
  const go = (to: string) => { close(); nav(to); };

  return (
    <>
      <button ref={trigger} type="button" className="acc-trigger" onClick={toggle} aria-expanded={!!place} aria-label={`Account menu, ${name}`}>
        <AccountFace id={user.id} name={name} size={32} />
        {showName && <span>{name}</span>}
      </button>
      {place && createPortal(
        <>
          <div className="acc-scrim" onClick={close} />
          <div
            className="acc-panel"
            role="dialog"
            aria-label="Switch account"
            style={place}
            onKeyDown={(e) => {
              if (e.key === "Escape") return close();
              const hit = !query && /^[1-5]$/.test(e.key) ? shown[Number(e.key) - 1] : undefined;
              if (hit) { e.preventDefault(); switchTo(hit.id); }
            }}
          >
            <label className="acc-search">
              <Search size={15} aria-hidden />
              <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find an account" aria-label="Find an account" />
            </label>
            <AccountList accounts={shown} activeId={activeId} onSwitch={switchTo} numbered={!query} />
            {!shown.length && <p className="acc-none">No account matches that.</p>}
            <button type="button" className="acc-item" onClick={() => void addAccount()}><Plus size={16} />Add account</button>
            <hr />
            <button type="button" className="acc-item" onClick={() => go("/settings")}><Settings size={16} />Settings</button>
            <button type="button" className="acc-item" onClick={() => go("/companies")}><Building2 size={16} />Companies</button>
            <div className="acc-themes" role="group" aria-label="Theme">
              {(["light", "dark", "system"] as Scheme[]).map((t) => (
                <button key={t} type="button" aria-pressed={scheme === t} onClick={() => { setLocal(t); setScheme(t); }}>
                  {t[0].toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
            <hr />
            <button type="button" className="acc-item" onClick={() => { close(); void signOutActive(); }}><LogOut size={16} />Sign out</button>
          </div>
        </>,
        document.body,
      )}
    </>
  );
}
