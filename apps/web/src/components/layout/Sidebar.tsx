import { NavLink } from "react-router-dom";
import { Shield } from "lucide-react";
import { Badge } from "@/components/arc/badge/badge";
import { useAdmin } from "../../hooks/useAdmin";
import { navIntent } from "../../lib/prefetch";
import AccountMenu from "./AccountMenu";
import Brand from "./Brand";
import { navItems, type NavItem } from "./navItems";
import { useCounts } from "./useCounts";
import styles from "./shell.module.css";

/** Desktop navigation. Hidden below 1024px, where the tab bar takes over. Mail first, then manage. */
export default function Sidebar() {
  const { isAdmin } = useAdmin();
  const counts = useCounts();

  const link = ({ to, label, icon: Icon, count }: NavItem) => {
    const n = count ? counts[count] : 0;
    return (
      <NavLink key={to} to={to} end={to === "/"} className={styles.link} {...navIntent(to)}>
        <Icon size={18} aria-hidden />
        <span className={styles.linkLabel}>{label}</span>
        {n > 0 && (
          <Badge size="sm" tone={count === "needsYou" ? "warning" : "neutral"} aria-label={`${n} ${count === "needsYou" ? "need your reply" : ""}`.trim()}>
            {n}
          </Badge>
        )}
      </NavLink>
    );
  };

  return (
    <aside className={styles.sidebar}>
      <div>
        <NavLink to="/" className={`${styles.brand} ${styles.sidebarBrand}`} aria-label="Mailroom home">
          <Brand />
        </NavLink>

        <nav className={styles.nav} aria-label="Main">
          <div className={styles.group}>
            <p className={styles.groupTitle}>Mail</p>
            {navItems.filter((i) => i.group === "mail").map(link)}
          </div>
          <div className={styles.group}>
            <p className={styles.groupTitle}>Manage</p>
            {navItems.filter((i) => i.group === "manage").map(link)}
            {isAdmin && (
              <NavLink to="/admin" className={styles.link}>
                <Shield size={18} aria-hidden />
                <span className={styles.linkLabel}>Admin</span>
              </NavLink>
            )}
          </div>
        </nav>
      </div>

      <div className={styles.foot}>
        <NavLink to="/status" className={styles.status}>
          <span className={styles.dot} aria-hidden /> All systems normal
        </NavLink>
        <AccountMenu showName />
      </div>
    </aside>
  );
}
