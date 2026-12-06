import { Route, Routes } from "react-router-dom";
import AppShell from "./components/layout/AppShell";
import All from "./pages/All";
import Companies from "./pages/Companies";
import SupportComplaints from "./pages/SupportComplaints";
import UpdatesTracking from "./pages/UpdatesTracking";
import Other from "./pages/Other";
import TicketDetail from "./pages/TicketDetail";
import SettingsPage from "./pages/Settings";
import RequireAuth from "./components/auth/RequireAuth";
import SecurityGate from "./components/auth/SecurityGate";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Status from "./pages/Status";
import Admin from "./pages/Admin";
import RequireAdmin from "./components/auth/RequireAdmin";

export default function App() {
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route path="signup" element={<Signup />} />
      <Route path="forgot-password" element={<ForgotPassword />} />
      <Route path="reset-password" element={<ResetPassword />} />
      <Route path="status" element={<Status />} />

      <Route element={<RequireAuth />}>
          <Route element={<SecurityGate />}>
            <Route element={<AppShell />}>
              <Route index element={<All />} />
              <Route path="support" element={<SupportComplaints />} />
              <Route path="updates" element={<UpdatesTracking />} />
              <Route path="other" element={<Other />} />
              <Route path="companies" element={<Companies />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="ticket/:id" element={<TicketDetail />} />
              <Route element={<RequireAdmin />}>
                <Route path="admin" element={<Admin />} />
              </Route>
            </Route>
          </Route>
      </Route>
      
    </Routes>
  );
}