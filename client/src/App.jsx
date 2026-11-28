import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Navbar from './components/Navbar';
import Mascot from './components/Mascot';
import LoginPage from './pages/LoginPage';
import StudentDashboard from './pages/StudentDashboard';
import BranchDashboard from './pages/BranchDashboard';
import AdminDashboard from './pages/AdminDashboard';
import WastePage from './pages/WastePage';
import StorePage from './pages/StorePage';
import CharityPage from './pages/CharityPage';
import LeaderboardPage from './pages/LeaderboardPage';

function LoadingScreen() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3">
      <Mascot mood="happy" size={76} float />
      <p className="text-sm font-bold text-muted">Warming up ReLoop Campus...</p>
    </div>
  );
}

function ProtectedShell({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 pt-4 pb-24 lg:py-6">{children}</main>
    </div>
  );
}

function RoleHome() {
  const { user } = useAuth();
  if (user.role === 'admin') return <AdminDashboard />;
  if (user.role === 'incharge') return <BranchDashboard />;
  return <StudentDashboard />;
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
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route
              path="/login"
              element={
                <PublicOnly>
                  <LoginPage />
                </PublicOnly>
              }
            />
            <Route path="/" element={<ProtectedShell><RoleHome /></ProtectedShell>} />
            <Route path="/waste" element={<ProtectedShell><WastePage /></ProtectedShell>} />
            <Route path="/store" element={<ProtectedShell><StorePage /></ProtectedShell>} />
            <Route path="/charity" element={<ProtectedShell><CharityPage /></ProtectedShell>} />
            <Route path="/leaderboard" element={<ProtectedShell><LeaderboardPage /></ProtectedShell>} />
            <Route path="/branch" element={<ProtectedShell><StaffOnly><BranchDashboard /></StaffOnly></ProtectedShell>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
