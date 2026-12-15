import { Outlet } from "react-router-dom";
import BottomNav from "./BottomNav";
import Sidebar from "./Sidebar";
import TopNav from "./TopNav";
import VibeSheet from "./VibeSheet";
import styles from "./shell.module.css";

export default function AppShell() {
  return (
    <div className={styles.shell}>
      {/* Kept for the Liquid Glass theme, which refracts through this filter. */}
      <svg className="glass-filter-defs" aria-hidden="true" focusable="false">
        <filter id="mailroom-liquid-glass-distortion" x="-15%" y="-15%" width="130%" height="130%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="1" seed="5" result="noise" />
          <feGaussianBlur in="noise" stdDeviation="1.5" result="soft-noise" />
          <feDisplacementMap in="SourceGraphic" in2="soft-noise" scale="48" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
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
      <Sidebar />
      <div className={styles.col}>
        <TopNav />
        <main id="main" tabIndex={-1} className={styles.main}>
          <Outlet />
        </main>
      </div>
      <BottomNav />
      <VibeSheet />
    </div>
  );
}
