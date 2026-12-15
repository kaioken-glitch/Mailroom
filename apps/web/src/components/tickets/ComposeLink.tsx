import { Link } from "react-router-dom";
import { PenLine } from "lucide-react";
import styles from "./compose.module.css";

/**
 * Starts a new email. It is the one primary action on every mail list.
 * Desktop: a button in the page header. Phones: a floating button in the thumb zone, above the tab bar.
 * Only one of the two is ever visible, so there is a single "New email" for screen readers.
 */
export default function ComposeLink() {
  return (
    <>
      <Link to="/compose" className={`${styles.btn} ${styles.inline}`}>
        <PenLine size={16} aria-hidden /> New email
      </Link>
      <Link to="/compose" className={`${styles.btn} ${styles.fab}`}>
        <PenLine size={18} aria-hidden /> New email
      </Link>
    </>
  );
}
