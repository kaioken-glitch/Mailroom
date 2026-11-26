import { Outlet } from "react-router-dom";
import BottomNav from "./BottomNav";
import TopNav from "./TopNav";

export default function AppShell() {
  return (
    <>
      <TopNav />
      <main className="container">
        <Outlet />
      </main>
      <BottomNav />
    </>
  );
}