import { PageLoader } from '@/components/ui/Loaders'
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { homeForRole } from '@/services/roles';

export function ProtectedRoute({ allowedRoles = [] }) {
  const { isAuthenticated, user, activeRole, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <PageLoader fullScreen label="Loading…" />
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/" replace state={{ from: location }} />;
  }

  const assigned = Array.isArray(user.roles) && user.roles.length > 0 ? user.roles : [user.role];
  const candidate = activeRole || user.activeRole || user.role;
  const currentRole = assigned.includes(candidate) ? candidate : (user.role || assigned[0]);

  // Check role authorization against the active role
  if (allowedRoles.length > 0 && !allowedRoles.includes(currentRole)) {
    // Redirect to the portal that matches this user's active role
    const home = homeForRole(currentRole);
    if (home) return <Navigate to={home} replace />;
    // Unsupported role
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

export default ProtectedRoute;

