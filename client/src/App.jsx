import { Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { LazyPages } from './routes/preload';
import AppShell from './components/AppShell';
import ErrorBoundary from './components/ErrorBoundary';
import Mascot from './components/Mascot';
import { Skeleton } from './components/UI';

function LoadingScreen() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3">
      <Mascot mood="happy" size={76} float />
      <p className="text-sm font-bold text-muted">Warming up ReLoop Campus...</p>
    </div>
  );
}

function PageFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-36" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}

function ProtectedShell({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <AppShell>
      <ErrorBoundary>
        <Suspense fallback={<PageFallback />}>{children}</Suspense>
      </ErrorBoundary>
    </AppShell>
  );
}

function RoleHome() {
  const { user } = useAuth();
  if (user.role === 'admin') return <LazyPages.AdminDashboard />;
  if (user.role === 'incharge') return <LazyPages.BranchDashboard />;
  return <LazyPages.StudentDashboard />;
}

function StaffOnly({ children }) {
  const { user } = useAuth();
  if (!['incharge', 'admin'].includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function PublicOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (user) return <Navigate to="/" replace />;
  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingScreen />}>{children}</Suspense>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <PreferencesProvider>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              <Route path="/login" element={<PublicOnly><LazyPages.LoginPage /></PublicOnly>} />
              <Route path="/" element={<ProtectedShell><RoleHome /></ProtectedShell>} />
              <Route path="/waste" element={<ProtectedShell><LazyPages.WastePage /></ProtectedShell>} />
              <Route path="/squads" element={<ProtectedShell><LazyPages.SquadsPage /></ProtectedShell>} />
              <Route path="/store" element={<ProtectedShell><LazyPages.StorePage /></ProtectedShell>} />
              <Route path="/charity" element={<ProtectedShell><LazyPages.CharityPage /></ProtectedShell>} />
              <Route path="/forum" element={<ProtectedShell><LazyPages.ForumPage /></ProtectedShell>} />
              <Route path="/badges" element={<ProtectedShell><LazyPages.BadgesPage /></ProtectedShell>} />
              <Route path="/leaderboard" element={<ProtectedShell><LazyPages.LeaderboardPage /></ProtectedShell>} />
              <Route path="/support" element={<ProtectedShell><LazyPages.SupportPage /></ProtectedShell>} />
              <Route path="/help" element={<ProtectedShell><LazyPages.HelpPage /></ProtectedShell>} />
              <Route path="/branch" element={<ProtectedShell><StaffOnly><LazyPages.BranchDashboard /></StaffOnly></ProtectedShell>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </PreferencesProvider>
    </BrowserRouter>
  );
}
