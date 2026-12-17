import UndoToast from "../tickets/UndoToast";
import { Outlet } from "react-router-dom";
import BottomNav from "./BottomNav";
import NavPill from "./NavPill";
import TopNav from "./TopNav";
import VibeSheet from "./VibeSheet";
import styles from "./shell.module.css";

export default function AppShell() {
  return (
    <div className={styles.shell}>
      <a
        className={styles.skip}
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        Skip to content
      </a>
      <div className={styles.col}>
        <TopNav />
        <main id="main" tabIndex={-1} className={styles.main}>
          <Outlet />
        </main>
      </div>
      <BottomNav />
      <NavPill />
      <VibeSheet />
      <UndoToast />
    </div>
  );
}
