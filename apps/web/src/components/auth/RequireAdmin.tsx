import { Navigate, Outlet } from "react-router-dom";
import { useAdmin } from "../../hooks/useAdmin";

/**
 * Hides admin pages from everyone else. This only decides what the browser shows:
 * every /api/admin/* route is checked again on the server by requireAdmin.
 */
export default function RequireAdmin() {
  const { isAdmin, loading } = useAdmin();
  if (loading) return <p className="muted center-screen">Loading</p>;
  if (!isAdmin) return <Navigate to="/" replace />;
  return <Outlet />;
}
