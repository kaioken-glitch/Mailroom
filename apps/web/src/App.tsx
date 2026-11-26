import { Route, Routes } from "react-router-dom";
import AppShell from "./components/layout/AppShell";
import All from "./pages/All";
import Companies from "./pages/Companies";
import SupportComplaints from "./pages/SupportComplaints";
import UpdatesTracking from "./pages/UpdatesTracking";
import TicketDetail from "./pages/TicketDetail";
import SettingsPage from "./pages/Settings";

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<All />} />
        <Route path="support" element={<SupportComplaints />} />
        <Route path="updates" element={<UpdatesTracking />} />
        <Route path="companies" element={<Companies />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="ticket/:id" element={<TicketDetail />} />
      </Route>
    </Routes>
  );
}