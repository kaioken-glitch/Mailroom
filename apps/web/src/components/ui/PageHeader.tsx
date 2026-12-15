import type { ReactNode } from "react";
import styles from "./page.module.css";

interface Props {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}

/** Title, one plain sentence of context, and the page's single primary action. */
export default function PageHeader({ title, description, actions }: Props) {
  return (
    <header className={styles.header}>
      <div className={styles.titles}>
        <h1 className={styles.title}>{title}</h1>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  );
}

/** Search on the left, filter on the right (stacked on phones). */
export function Toolbar({ children }: { children: ReactNode }) {
  return <div className={styles.toolbar}>{children}</div>;
}

/** The vertical rhythm of a list page. */
export function PageStack({ children }: { children: ReactNode }) {
  return <div className={styles.stack}>{children}</div>;
}
