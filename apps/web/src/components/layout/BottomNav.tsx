import { NavLink } from "react-router-dom";
import { navIntent } from "../../lib/prefetch";
import { navItems } from "./navItems";
import { useCounts } from "./useCounts";
import styles from "./shell.module.css";

/** Phone tab bar: five destinations at most, in reach of the thumb. */
export default function BottomNav() {
  const counts = useCounts();
  return (
    <nav className={styles.tabbar} aria-label="Main">
      {navItems.filter((i) => i.tab).map(({ to, short, icon: Icon, count }) => {
        const n = count === "needsYou" ? counts.needsYou : 0;
        return (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={styles.tab}
            {...navIntent(to)}
          >
            {({ isActive }) => (
              <>
                <span className={styles.tabIcon}>
                  <Icon size={22} strokeWidth={isActive ? 2.4 : 2} aria-hidden />
                  {n > 0 && (
                    <span className={styles.tabCount} role="img" aria-label={`${n} need your reply`}>
                      {n > 9 ? "9+" : n}
                    </span>
                  )}
                </span>
                <span>{short}</span>
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
