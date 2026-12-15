import { NavLink } from "react-router-dom";
import Brand from "./Brand";
import AccountMenu from "./AccountMenu";
import styles from "./shell.module.css";

/** Slim header for phones and tablets. Brand on the left, account menu on the right. */
export default function TopNav() {
  return (
    <header className={styles.topbar}>
      <NavLink to="/" className={styles.brand} aria-label="Mailroom home">
        <Brand />
      </NavLink>
      <AccountMenu />
    </header>
  );
}
