import { Outlet } from "react-router-dom";

/**
 * Backup security wall. Sits between sign-in and the app.
 * Empty on purpose: the rule is defined later, and it must also be
 * enforced server-side (RLS or the API), not only here.
 */
export default function SecurityGate() {
  return <Outlet />;
}