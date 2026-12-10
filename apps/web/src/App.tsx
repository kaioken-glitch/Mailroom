import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";

import AppShell from "./components/layout/AppShell";
import RequireAuth from "./components/auth/RequireAuth";
import SecurityGate from "./components/auth/SecurityGate";
import RequireAdmin from "./components/auth/RequireAdmin";
import { LoadingScreen } from "./components/LoadingScreen";

const All = lazy(() => import("./pages/All"));
const Companies = lazy(() => import("./pages/Companies"));
const SupportComplaints = lazy(() => import("./pages/SupportComplaints"));
const UpdatesTracking = lazy(() => import("./pages/UpdatesTracking"));
const Other = lazy(() => import("./pages/Other"));
const Compose = lazy(() => import("./pages/Compose"));
const TicketDetail = lazy(() => import("./pages/TicketDetail"));
const SettingsPage = lazy(() => import("./pages/Settings"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Status = lazy(() => import("./pages/Status"));
const Admin = lazy(() => import("./pages/Admin"));
const Landing = lazy(() => import("./pages/Landing"));

export default function App() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        <Route path="welcome" element={<Landing />} />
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
              <Route path="compose" element={<Compose />} />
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
    </Suspense>
  );
}