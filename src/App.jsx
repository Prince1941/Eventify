import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import AdminDashboard from './pages/AdminDashboard';
import EventDetails from './pages/EventDetails';
import EventsPage from './pages/EventsPage';
import LoginPage from './pages/LoginPage';
import ManageEvents from './pages/ManageEvents';
import ManageRegistrationsPage from './pages/ManageRegistrationsPage';
import MyRegistrationsPage from './pages/MyRegistrationsPage';
import NotFoundPage from './pages/NotFoundPage';
import StudentDashboard from './pages/StudentDashboard';
import UnauthorizedPage from './pages/UnauthorizedPage';

function HomeRedirect() {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <Navigate to={user.role === 'admin' ? '/admin' : '/student'} replace />
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />

            {/* Authenticated shared shell layout */}
            <Route element={<ProtectedRoute allowedRoles={['student', 'admin']} />}>
              <Route element={<Layout />}>
                <Route path="/events" element={<EventsPage />} />
                <Route path="/events/:eventId" element={<EventDetails />} />

                {/* Student-only protected routes */}
                <Route element={<ProtectedRoute allowedRoles={['student']} />}>
                  <Route path="/student" element={<StudentDashboard />} />
                  <Route
                    path="/student/registrations"
                    element={<MyRegistrationsPage />}
                  />
                </Route>

                {/* Admin-only protected routes */}
                <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                  <Route path="/admin" element={<AdminDashboard />} />
                  <Route path="/admin/events" element={<ManageEvents />} />
                  <Route
                    path="/admin/registrations"
                    element={<ManageRegistrationsPage />}
                  />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
