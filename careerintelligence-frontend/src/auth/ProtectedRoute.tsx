import { Navigate, Outlet, useLocation } from "react-router-dom";
import { roleHome, useAuth, type UserRole } from "./AuthContext";

export default function ProtectedRoute({
  allowedRole,
}: {
  allowedRole: UserRole;
}) {
  const { user, accessToken } = useAuth();
  const location = useLocation();
  if (!user || !accessToken) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user.role !== allowedRole) {
    return <Navigate to={roleHome(user.role)} replace />;
  }

  return <Outlet />;
}
