import { Outlet } from "react-router-dom";
import BottomNav from "./BottomNav";
import Sidebar from "./Sidebar";
import TopNav from "./TopNav";

export default function AppShell() {
  return (
    <div className="app">
      <a className="skip" href="#main">Skip to content</a>
      <Sidebar />
      <div className="app-col">
        <TopNav />
        <main id="main" tabIndex={-1} className="container">
          <Outlet />
        </main>
      </div>
      <BottomNav />
    </div>
  );
}