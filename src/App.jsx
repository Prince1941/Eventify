import { Loader2 } from 'lucide-react';
import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
const LandingPage = lazy(() => import('./pages/LandingPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const UnauthorizedPage = lazy(() => import('./pages/UnauthorizedPage'));
const VerifyCertificatePage = lazy(() => import('./pages/VerifyCertificatePage'));
const EventsPage = lazy(() => import('./pages/EventsPage'));
const EventDetails = lazy(() => import('./pages/EventDetails'));
const AnnouncementsPage = lazy(() => import('./pages/AnnouncementsPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const AiAssistantPage = lazy(() => import('./pages/AiAssistantPage'));

const StudentDashboard = lazy(() => import('./pages/StudentDashboard'));
const MyRegistrationsPage = lazy(() => import('./pages/MyRegistrationsPage'));
const MyEventPassesPage = lazy(() => import('./pages/MyEventPassesPage'));
const MyCertificatesPage = lazy(() => import('./pages/MyCertificatesPage'));
const EventCalendarPage = lazy(() => import('./pages/EventCalendarPage'));
const WishlistPage = lazy(() => import('./pages/WishlistPage'));
const EventFeedbackPage = lazy(() => import('./pages/EventFeedbackPage'));
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage'));
const BadgesPage = lazy(() => import('./pages/BadgesPage'));
const StudentVolunteersPage = lazy(() => import('./pages/StudentVolunteersPage'));
const FindMyTeamPage = lazy(() => import('./pages/FindMyTeamPage'));

const AttendanceScannerPage = lazy(() => import('./pages/AttendanceScannerPage'));
const AdminAttendancePage = lazy(() => import('./pages/AdminAttendancePage'));
const AdminVolunteersPage = lazy(() => import('./pages/AdminVolunteersPage'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AdminAdvancedAnalyticsPage = lazy(() => import('./pages/AdminAdvancedAnalyticsPage'));
const AdminBulkOperationsPage = lazy(() => import('./pages/AdminBulkOperationsPage'));
const AdminActivityLogsPage = lazy(() => import('./pages/AdminActivityLogsPage'));
const AdminDepartmentReportsPage = lazy(() => import('./pages/AdminDepartmentReportsPage'));
const ManageEvents = lazy(() => import('./pages/ManageEvents'));
const ManageRegistrations = lazy(() => import('./pages/ManageRegistrations'));
const AdminCertificatesPage = lazy(() => import('./pages/AdminCertificatesPage'));
const AdminCollegesPage = lazy(() => import('./pages/AdminCollegesPage'));
const AdminVenuesPage = lazy(() => import('./pages/AdminVenuesPage'));
const AdminAnnouncementsPage = lazy(() => import('./pages/AdminAnnouncementsPage'));
const AdminFeedbackPage = lazy(() => import('./pages/AdminFeedbackPage'));
const AiFeedbackInsightsPage = lazy(() => import('./pages/AiFeedbackInsightsPage'));
const AiPopularityPage = lazy(() => import('./pages/AiPopularityPage'));
const AiScheduleOptimizerPage = lazy(() => import('./pages/AiScheduleOptimizerPage'));

function PageLoadingFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center p-8 text-sm font-medium text-slate-500">
      <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
      Loading page...
    </div>
  );
}

function HomeRedirect() {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return <PageLoadingFallback />;
  }

  if (!isAuthenticated || !user) {
    return <LandingPage />;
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
        <Suspense fallback={<PageLoadingFallback />}>
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/index.html" element={<Navigate to="/" replace />} />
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
                <Route path="/announcements" element={<AnnouncementsPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/assistant" element={<AiAssistantPage />} />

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
                  <Route path="/student/calendar" element={<EventCalendarPage />} />
                  <Route path="/student/wishlist" element={<WishlistPage />} />
                  <Route path="/student/feedback" element={<EventFeedbackPage />} />
                  <Route path="/student/leaderboard" element={<LeaderboardPage />} />
                  <Route path="/student/badges" element={<BadgesPage />} />
                  <Route
                    path="/student/volunteers"
                    element={<StudentVolunteersPage />}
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
                  <Route
                    path="/admin/volunteers"
                    element={<AdminVolunteersPage />}
                  />
                </Route>

                {/* Admin-only protected routes */}
                <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                  <Route path="/admin" element={<AdminDashboard />} />
                  <Route
                    path="/admin/analytics"
                    element={<AdminAdvancedAnalyticsPage />}
                  />
                  <Route
                    path="/admin/bulk"
                    element={<AdminBulkOperationsPage />}
                  />
                  <Route
                    path="/admin/logs"
                    element={<AdminActivityLogsPage />}
                  />
                  <Route
                    path="/admin/reports/departments"
                    element={<AdminDepartmentReportsPage />}
                  />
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
                  <Route path="/admin/venues" element={<AdminVenuesPage />} />
                  <Route
                    path="/admin/announcements"
                    element={<AdminAnnouncementsPage />}
                  />
                  <Route path="/admin/feedback" element={<AdminFeedbackPage />} />
                  <Route path="/admin/leaderboard" element={<LeaderboardPage />} />
                  <Route path="/admin/badges" element={<BadgesPage />} />
                  <Route
                    path="/admin/ai-feedback"
                    element={<AiFeedbackInsightsPage />}
                  />
                  <Route
                    path="/admin/ai-popularity"
                    element={<AiPopularityPage />}
                  />
                  <Route
                    path="/admin/ai-schedule"
                    element={<AiScheduleOptimizerPage />}
                  />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
