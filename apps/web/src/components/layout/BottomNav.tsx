import { NavLink } from "react-router-dom";
import { navIntent } from "../../lib/prefetch";
import { navItems } from "./navItems";
import { useCounts } from "./useCounts";

export default function BottomNav() {
  const counts = useCounts();
  return (
    <nav className="bottomnav" aria-label="Main">
      {navItems.map(({ to, short, icon: Icon, count }) => {
        const n = count === "needsYou" ? counts.needsYou : 0;
        return (
          <NavLink key={to} to={to} end={to === "/"} aria-label={short} title={short} {...navIntent(to)}>
            <span className="bn-icon">
              <Icon size={22} aria-hidden />
              {n > 0 && <span className="bn-dot" aria-label={`${n} need you`} />}
            </span>
            <span className="bn-label">{short}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
