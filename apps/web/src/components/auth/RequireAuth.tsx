import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { LoadingScreen } from "../LoadingScreen";

export default function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingScreen />;
  // Visitors opening the bare address see the landing page first; deep links still go to login.
  if (!user) return <Navigate to={location.pathname === "/" ? "/welcome" : "/login"} replace state={{ from: location.pathname }} />;
  return <Outlet />;
}