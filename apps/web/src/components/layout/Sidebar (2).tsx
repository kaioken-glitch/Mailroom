import { NavLink } from "react-router-dom";
import { Shield } from "lucide-react";
import { useAdmin } from "../../hooks/useAdmin";
import { useAuth } from "../../hooks/useAuth";
import { navIntent } from "../../lib/prefetch";
import { displayName } from "../../lib/user";
import Avatar from "../ui/Avatar";
import Brand from "./Brand";
import { navItems } from "./navItems";
import { useCounts } from "./useCounts";

/** Desktop navigation. Hidden below 900px, where BottomNav takes over. */
export default function Sidebar() {
  const { isAdmin } = useAdmin();
  const { user } = useAuth();
  const counts = useCounts();
  const name = displayName(user);

  return (
    <aside className="sidebar">
      <NavLink to="/" className="brand" aria-label="Mailroom home">
        <Brand />
      </NavLink>

      <nav className="side-links" aria-label="Main">
        {navItems.map(({ to, label, icon: Icon, count }) => {
          const n = count ? counts[count] : 0;
          return (
            <NavLink key={to} to={to} end={to === "/"} className="side-link" aria-label={label} title={label} {...navIntent(to)}>
              <Icon size={18} aria-hidden />
              <span className="side-label">{label}</span>
              {n > 0 && <span className={`count-pill ${count === "needsYou" ? "hot" : ""}`}>{n}</span>}
            </NavLink>
          );
        })}
        {isAdmin && (
          <NavLink to="/admin" className="side-link" aria-label="Admin" title="Admin">
            <Shield size={18} aria-hidden />
            <span className="side-label">Admin</span>
          </NavLink>
        )}
      </nav>

      <div className="side-foot">
        <NavLink to="/status" className="side-status">
          <span className="live-dot" aria-hidden /> All systems normal
        </NavLink>
        <NavLink to="/settings" className="side-user">
          <Avatar name={name} size={32} />
          <span className="side-user-text">
            <strong>{name}</strong>
            <small className="muted">{user?.email}</small>
          </span>
        </NavLink>
      </div>
    </aside>
  );
}
