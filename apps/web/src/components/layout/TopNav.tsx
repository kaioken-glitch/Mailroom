import { NavLink } from "react-router-dom";
import { useAdmin } from "../../hooks/useAdmin";
import { navItems } from "./navItems";
import Logo from "../../assets/logo.svg";

export default function TopNav() {
  const { isAdmin } = useAdmin();
  return (
    <header className="topnav">
      <div className="topnav-inner">
        <NavLink to="/" className="brand">
            <img src={Logo} alt="Mailroom" />
        </NavLink>
        <nav className="navlinks">
          {navItems.map(({ to, label }) => (
            <NavLink key={to} to={to} end={to === "/"} className="navlink">
              {label}
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink to="/admin" className="navlink">
              Admin
            </NavLink>
          )}
        </nav>
      </div>
    </header>
  );
}