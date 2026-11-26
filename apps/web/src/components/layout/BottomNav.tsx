import { NavLink } from "react-router-dom";
import { navItems } from "./navItems";

export default function BottomNav() {
  return (
    <nav className="bottomnav">
      {navItems.map(({ to, short, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === "/"}>
          <Icon size={20} />
          {short}
        </NavLink>
      ))}
    </nav>
  );
}