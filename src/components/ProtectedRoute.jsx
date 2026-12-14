import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Role-based route guard.
 * - Redirects unauthenticated visitors to /login.
 * - Redirects authenticated users without an allowed role to /unauthorized.
 * - Supports both wrapper children (<ProtectedRoute><Page /></ProtectedRoute>)
 *   and nested route layouts (<Route element={<ProtectedRoute allowedRoles={['admin']} />}>).
 */
export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children ? children : <Outlet />;
}
