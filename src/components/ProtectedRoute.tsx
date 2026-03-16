import { Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { isAuthenticated } from '../utils/auth';

const ProtectedRoute = ({ children, isAuth }) => {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    // Use the passed isAuth prop if available, otherwise check localStorage
    const checkAuth = () => {
      const authStatus = isAuth !== undefined ? isAuth : isAuthenticated();
      setAuthenticated(authStatus);
      setAuthChecked(true);
    };

    checkAuth();

    // Listen for auth changes
    const handleAuthChange = () => {
      setAuthenticated(isAuthenticated());
    };

    const handleLogout = () => {
      setAuthenticated(false);
    };

    window.addEventListener('auth-login', handleAuthChange);
    window.addEventListener('auth-logout', handleLogout);

    return () => {
      window.removeEventListener('auth-login', handleAuthChange);
      window.removeEventListener('auth-logout', handleLogout);
    };
  }, [isAuth]);

  // Show loading while checking authentication
  if (!authChecked) {
    return <div>Loading...</div>;
  }

  if (!authenticated) {
    return <Navigate to="/login" replace />;
  }
  
  return children;
};

export default ProtectedRoute;