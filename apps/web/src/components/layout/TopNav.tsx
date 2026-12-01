import { NavLink } from "react-router-dom";
import Brand from "./Brand";

/** Slim header for phones and tablets. */
export default function TopNav() {
  return (
    <header className="topbar">
      <NavLink to="/" className="brand" aria-label="Mailroom home">
        <Brand />
      </NavLink>
    </header>
  );
}
