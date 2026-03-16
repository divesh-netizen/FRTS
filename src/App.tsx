import { useEffect, useState } from 'react';
import {
  BrowserRouter,
  Route,
  Routes,
  Navigate,
  useNavigate
} from 'react-router-dom';
import { ToastContainer } from 'react-toastify';

import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';

import Dashboard from './pages/Dashboard';
import Home from './pages/Home';
import Login from './pages/Login';
import ZoneManagement from './pages/ZoneManagement';
import ZoneAlerts from './pages/ZoneAlerts';
import GridSettings from './pages/Settings';

import { isAuthenticated, logout } from './utils/auth';
import { showSuccess } from './services/notificationService';
import { PreferencesProvider } from './context/PreferencesContext';

function AppContent() {
  const [isAuth, setIsAuth] = useState(() => isAuthenticated());
  const navigate = useNavigate();

  useEffect(() => {
    setIsAuth(isAuthenticated());
  }, []);

  const handleLogout = () => {
  logout();

  localStorage.removeItem('username');
  localStorage.removeItem('active_store_id');
  localStorage.removeItem('active_store_preferences'); // FIXED

  setIsAuth(false);

  showSuccess('You have been logged out successfully');

  navigate('/login', { replace: true });
};

  const AppRoutes = (
    <>
      <Navbar
        isAuthenticated={isAuth}
        onLogout={handleLogout}
      />

      <main className="main-content">
        <Routes>
          {/* PUBLIC */}
          <Route
            path="/"
            element={<Home isAuthenticated={isAuth} />}
          />

          <Route
            path="/login"
            element={
              isAuth
                ? <Navigate to="/dashboard" replace />
                : <Login setIsAuth={setIsAuth} />
            }
          />

          {/* PROTECTED */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute isAuth={isAuth}>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/zones"
            element={
              <ProtectedRoute isAuth={isAuth}>
                <ZoneManagement />
              </ProtectedRoute>
            }
          />

          <Route
            path="/zone-alerts"
            element={
              <ProtectedRoute isAuth={isAuth}>
                <ZoneAlerts />
              </ProtectedRoute>
            }
          />

          <Route
            path="/settings"
            element={
              <ProtectedRoute isAuth={isAuth}>
                <GridSettings />
              </ProtectedRoute>
            }
          />

          {/* FALLBACK */}
          <Route
            path="*"
            element={
              isAuth
                ? <Navigate to="/dashboard" replace />
                : <Navigate to="/" replace />
            }
          />
        </Routes>
      </main>

      <ToastContainer
        position="top-right"
        autoClose={3000}
        theme="light"
      />
    </>
  );
  return isAuth ? (
    <PreferencesProvider>
      <div className="app">{AppRoutes}</div>
    </PreferencesProvider>
  ) : (
    <div className="app">{AppRoutes}</div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
