import { useRef, useState } from "react";
import type { FocusEvent, PointerEvent } from "react";
import { NavLink, matchPath, useLocation } from "react-router-dom";
import { Shield } from "lucide-react";
import { useAdmin } from "../../hooks/useAdmin";
import { navIntent } from "../../lib/prefetch";
import AccountMenu from "./AccountMenu";
import { navItems, type CountKey } from "./navItems";
import { useCounts } from "./useCounts";
import styles from "./navpill.module.css";

/** Pixels the pointer must travel into a neighbouring item before the label moves to it, so resting on a seam never flips back and forth. */
const HYSTERESIS = 4;

interface PillItem {
  to: string;
  label: string;
  short: string;
  icon: (typeof navItems)[number]["icon"];
  count?: CountKey;
}

/**
 * Desktop navigation: a floating pill at the bottom of the window. One destination always shows its name (the page you are on);
 * pointing at or tabbing to another moves the name there while its neighbours slide aside. Hidden below 1024px, where the tab bar takes over.
 */
export default function NavPill() {
  const { isAdmin } = useAdmin();
  const counts = useCounts();
  const { pathname } = useLocation();
  const [intent, setIntent] = useState<string | null>(null);
  const pointerOver = useRef<string | null>(null);
  const pointerAt = useRef<{ x: number; y: number } | null>(null);
  const keyFocus = useRef<string | null>(null);

  const items: PillItem[] = [
    ...navItems,
    ...(isAdmin ? [{ to: "/admin", label: "Admin", short: "Admin", icon: Shield } as PillItem] : []),
  ];
  const activeId = items.find((item) => matchPath({ path: item.to, end: item.to === "/" }, pathname))?.to ?? null;
  const expandedId = intent && items.some((item) => item.to === intent) ? intent : activeId;

  // Hover follows real pointer movement only. Expanding moves the items, and an item that slides under a resting pointer must not take over.
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") return;
    const at = pointerAt.current;
    if (at && Math.abs(at.x - event.clientX) < 1 && Math.abs(at.y - event.clientY) < 1) return;
    pointerAt.current = { x: event.clientX, y: event.clientY };
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-nav-item]");
    const id = target?.dataset.id;
    if (!target || !id) {
      if (pointerOver.current) { pointerOver.current = null; setIntent(keyFocus.current); }
      return;
    }
    if (id === pointerOver.current) return;
    if (pointerOver.current) {
      const box = target.getBoundingClientRect();
      if (event.clientX < box.left + HYSTERESIS || event.clientX > box.right - HYSTERESIS) return;
    }
    pointerOver.current = id;
    setIntent(id);
  };
  const onPointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") return;
    pointerAt.current = null;
    pointerOver.current = null;
    setIntent(keyFocus.current);
  };
  const onItemFocus = (id: string, event: FocusEvent<HTMLAnchorElement>) => {
    let visible = true;
    try { visible = event.currentTarget.matches(":focus-visible"); } catch { /* older engines expand on any focus */ }
    if (!visible) return;
    keyFocus.current = id;
    setIntent(id);
  };
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    keyFocus.current = null;
    setIntent(pointerOver.current);
  };

  return (
    <nav className={styles.dock} aria-label="Main">
      <div className={styles.pill} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave} onBlur={onBlur}>
        <span className={styles.mark} role="img" aria-label="Mailroom" />
        <span className={styles.sep} aria-hidden />
        {items.map(({ to, label, short, icon: Icon, count }) => {
          const n = count ? counts[count] : 0;
          const urgent = count === "needsYou";
          return (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={styles.item}
              data-nav-item=""
              data-id={to}
              data-expanded={expandedId === to || undefined}
              aria-label={n > 0 ? `${label}, ${n}${urgent ? " need your reply" : ""}` : label}
              onFocus={(event) => onItemFocus(to, event)}
              {...navIntent(to)}
            >
              <span className={styles.icon} aria-hidden>
                <Icon size={18} />
                {n > 0 && <span className={styles.count} data-tone={urgent ? "warning" : undefined}>{n > 9 ? "9+" : n}</span>}
              </span>
              <span className={styles.labelWrap} aria-hidden>
                <span className={styles.clip}><span className={styles.text}>{short}</span></span>
              </span>
            </NavLink>
          );
        })}
        <span className={styles.sep} aria-hidden />
        <div className={styles.account}>
          <AccountMenu />
          <span className={styles.status} role="img" aria-label="All systems normal" title="All systems normal" />
        </div>
      </div>
    </nav>
  );
}