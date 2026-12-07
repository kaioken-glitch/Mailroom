
import { NavLink } from "react-router-dom";
import { Shield } from "lucide-react";
import { useAdmin } from "../../hooks/useAdmin";
import { useAuth } from "../../hooks/useAuth";
import { displayName } from "../../lib/user";
import Avatar from "../ui/Avatar";
import Brand from "./Brand";
import { navItems } from "./navItems";
import { useCounts } from "./useCounts";

/** Desktop navigation. Hidden below 900px, where BottomNav takes over. Mail folders first, then manage. */
export default function Sidebar() {
  const { isAdmin } = useAdmin();
  const { user } = useAuth();
  const counts = useCounts();
  const name = displayName(user);

  const link = ({ to, label, icon: Icon, count }: (typeof navItems)[number]) => {
    const n = count ? counts[count] : 0;
    return (
      <NavLink key={to} to={to} end={to === "/"} className="side-link" aria-label={label} title={label}>
        <Icon size={18} aria-hidden />
        <span className="side-label">{label}</span>
        {n > 0 && <span className={`count-pill ${count === "needsYou" ? "hot" : ""}`}>{n}</span>}
      </NavLink>
    );
  };

  const mail = navItems.filter((i) => i.to !== "/companies" && i.to !== "/settings");
  const manage = navItems.filter((i) => i.to === "/companies" || i.to === "/settings");

  return (
    <aside className="sidebar">
      <NavLink to="/" className="brand" aria-label="Mailroom home">
        <Brand />
      </NavLink>

      <nav className="side-links" aria-label="Main">
        <p className="side-heading">Mail</p>
        {mail.map(link)}
        <p className="side-heading">Manage</p>
        {manage.map(link)}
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
          <Avatar name={name} size={36} />
          <span className="side-user-text">
            <strong>{name}</strong>
            <small className="muted">{user?.email}</small>
          </span>
        </NavLink>
      </div>
    </aside>
  );
}