import { Navigate, Outlet } from "react-router-dom";
import { useAdmin } from "../../hooks/useAdmin";
import { LoadingScreen } from "../LoadingScreen";

/**
 * Hides admin pages from everyone else. This only decides what the browser shows:
 * every /api/admin/* route is checked again on the server by requireAdmin.
 */
export default function RequireAdmin() {
  const { isAdmin, loading } = useAdmin();
  if (loading) return <LoadingScreen />;
  if (!isAdmin) return <Navigate to="/" replace />;
  return <Outlet />;
}
