import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import AdminAttendancePage from './pages/AdminAttendancePage';
import AdminCertificatesPage from './pages/AdminCertificatesPage';
import AdminCollegesPage from './pages/AdminCollegesPage';
import AdminDashboard from './pages/AdminDashboard';
import AttendanceScannerPage from './pages/AttendanceScannerPage';
import EventDetails from './pages/EventDetails';
import EventsPage from './pages/EventsPage';
import FindMyTeamPage from './pages/FindMyTeamPage';
import LoginPage from './pages/LoginPage';
import ManageEvents from './pages/ManageEvents';
import ManageRegistrations from './pages/ManageRegistrations';
import MyCertificatesPage from './pages/MyCertificatesPage';
import MyEventPassesPage from './pages/MyEventPassesPage';
import MyRegistrationsPage from './pages/MyRegistrationsPage';
import NotFoundPage from './pages/NotFoundPage';
import NotificationsPage from './pages/NotificationsPage';
import StudentDashboard from './pages/StudentDashboard';
import UnauthorizedPage from './pages/UnauthorizedPage';
import VerifyCertificatePage from './pages/VerifyCertificatePage';

function HomeRedirect() {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <Navigate
      to={
        user.role === 'admin'
          ? '/admin'
          : user.role === 'organizer'
            ? '/admin/scanner'
            : '/student'
      }
      replace
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />
          <Route path="/verify-certificate" element={<VerifyCertificatePage />} />
          <Route
            path="/verify-certificate/:certificateCode"
            element={<VerifyCertificatePage />}
          />

          {/* Authenticated shared shell layout */}
          <Route
            element={
              <ProtectedRoute allowedRoles={['student', 'admin', 'organizer']} />
            }
          >
            <Route element={<Layout />}>
              <Route path="/events" element={<EventsPage />} />
              <Route path="/events/:eventId" element={<EventDetails />} />
              <Route path="/notifications" element={<NotificationsPage />} />

              {/* Student-only protected routes */}
              <Route element={<ProtectedRoute allowedRoles={['student']} />}>
                <Route path="/student" element={<StudentDashboard />} />
                <Route
                  path="/student/registrations"
                  element={<MyRegistrationsPage />}
                />
                <Route path="/student/passes" element={<MyEventPassesPage />} />
                <Route
                  path="/student/certificates"
                  element={<MyCertificatesPage />}
                />
                <Route path="/student/find-team" element={<FindMyTeamPage />} />
              </Route>

              {/* Admin & Organizer Attendance routes */}
              <Route
                element={
                  <ProtectedRoute allowedRoles={['admin', 'organizer']} />
                }
              >
                <Route
                  path="/admin/scanner"
                  element={<AttendanceScannerPage />}
                />
                <Route
                  path="/admin/attendance"
                  element={<AdminAttendancePage />}
                />
              </Route>

              {/* Admin-only protected routes */}
              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/events" element={<ManageEvents />} />
                <Route
                  path="/admin/registrations"
                  element={<ManageRegistrations />}
                />
                <Route
                  path="/admin/certificates"
                  element={<AdminCertificatesPage />}
                />
                <Route
                  path="/admin/colleges"
                  element={<AdminCollegesPage />}
                />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
