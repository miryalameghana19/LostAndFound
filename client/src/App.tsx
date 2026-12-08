import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { GuestOnlyRoute, ProtectedRoute } from '@/components/auth/RouteGuards';
import { AppLayout } from '@/components/layout/AppLayout';
import { LoadingState } from '@/components/ui/StateViews';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { LandingPage } from '@/pages/LandingPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { SignInPage } from '@/pages/SignInPage';

const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const EditReportPage = lazy(() =>
  import('@/pages/EditReportPage').then((m) => ({ default: m.EditReportPage }))
);
const ReportLostPage = lazy(() =>
  import('@/pages/ReportLostPage').then((m) => ({ default: m.ReportLostPage }))
);
const ReportFoundPage = lazy(() =>
  import('@/pages/ReportFoundPage').then((m) => ({ default: m.ReportFoundPage }))
);
const DiscoverMatchesPage = lazy(() =>
  import('@/pages/DiscoverMatchesPage').then((m) => ({ default: m.DiscoverMatchesPage }))
);
const MatchDetailsPage = lazy(() =>
  import('@/pages/MatchDetailsPage').then((m) => ({ default: m.MatchDetailsPage }))
);
const OwnershipVerificationPage = lazy(() =>
  import('@/pages/OwnershipVerificationPage').then((m) => ({
    default: m.OwnershipVerificationPage
  }))
);
const NotificationsPage = lazy(() =>
  import('@/pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const RecoveryCoordinationPage = lazy(() =>
  import('@/pages/RecoveryCoordinationPage').then((m) => ({
    default: m.RecoveryCoordinationPage
  }))
);

export function AppRoutes() {
  return (
    <AppLayout>
      <Suspense fallback={<LoadingState message="Loading page..." />}>
        <Routes>
          {/* Public Pages */}
          <Route path="/" element={<LandingPage />} />

          <Route element={<GuestOnlyRoute />}>
            <Route path="/login" element={<SignInPage />} />
            <Route path="/sign-in" element={<SignInPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Protected User Pages */}
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/edit-report/:reportType/:id" element={<EditReportPage />} />
            <Route path="/report-lost" element={<ReportLostPage />} />
            <Route path="/report-found" element={<ReportFoundPage />} />
            <Route path="/matches" element={<DiscoverMatchesPage />} />
            <Route path="/matches/:id" element={<MatchDetailsPage />} />
            <Route path="/verify" element={<OwnershipVerificationPage />} />
            <Route path="/verify/:matchId" element={<OwnershipVerificationPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/recovery" element={<RecoveryCoordinationPage />} />
            <Route path="/recovery/:matchId" element={<RecoveryCoordinationPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </AppLayout>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;
