import { Link, useLocation } from 'react-router-dom';
import { useEffect, useState, useRef } from 'react';
import { showError } from '../services/notificationService';
import PreferencesService from '../services/preferenceService';
import { usePreferences } from '../context/PreferencesContext';

const Navbar = ({ isAuthenticated, onLogout }) => {
  const location = useLocation();
  const path = location.pathname;

  const username = localStorage.getItem('username');

  const [stores, setStores] = useState([]);

  const { loadStore, storeId } = usePreferences() || {};

  const [selectedStore, setSelectedStore] = useState(storeId || '');

  const initializedRef = useRef(false);

  const showStoreSelector =
    isAuthenticated &&
    (path === '/zones' || path === '/zone-alerts' || path === '/dashboard');

  useEffect(() => {
    if (storeId) {
      setSelectedStore(storeId);
    }
  }, [storeId]);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (!showStoreSelector) return;
    if (!loadStore) return;

    const fetchStores = async () => {
      try {
        const scopes = await PreferencesService.getScopes();
        const storeScope = scopes.find(s => s.scope === 'store_area');
        const storeList = storeScope?.objects || [];

        setStores(storeList);

        if (storeList.length === 0) return;

        if (!initializedRef.current) {
          initializedRef.current = true;

          const persistedId = localStorage.getItem('active_store_id');
          const validStore = storeList.find(s => s.id === persistedId);
          const storeIdToUse = validStore
            ? validStore.id
            : storeList[0].id;

          await loadStore(storeIdToUse);
        }
      } catch {
        showError('Failed to load stores');
      }
    };

    fetchStores();
  }, [isAuthenticated, showStoreSelector, loadStore]);

  const handleStoreChange = async (e) => {
    if (!isAuthenticated || !loadStore) return;

    const newStoreId = e.target.value;

    try {
      PreferencesService.persistActiveStore(newStoreId);
      await loadStore(newStoreId);
    } catch {
      showError('Failed to load store settings');
    }
  };

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <div className="navbar-left">
          <Link to="/" className="navbar-logo bio-sans-bold">
            VisBi
          </Link>

          {isAuthenticated && username && (
            <span className="navbar-username">· {username}</span>
          )}
        </div>

        <div className="navbar-links">
          {!isAuthenticated && path !== '/' && (
            <Link to="/" className="navbar-link">Home</Link>
          )}

          {!isAuthenticated && path !== '/login' && (
            <Link to="/login" className="navbar-link">Login</Link>
          )}

          {isAuthenticated && path !== '/dashboard' && (
            <Link to="/dashboard" className="navbar-link">Dashboard</Link>
          )}

          {isAuthenticated &&
            (path === '/dashboard' ||
             path === '/zone-alerts' ||
             path === '/settings') && (
              <Link to="/zones" className="navbar-link">
                Zones
              </Link>
          )}

          {isAuthenticated &&
            (path === '/dashboard' ||
             path === '/zones' ||
             path === '/settings') && (
              <Link to="/zone-alerts" className="navbar-link">
                Zone Alerts
              </Link>
          )}

          {showStoreSelector && stores.length > 0 && (
            <div className="navbar-select-wrapper">
              <select
                className="navbar-store-selector"
                value={selectedStore || ''}
                onChange={handleStoreChange}
              >
                {stores.map(store => (
                  <option key={store.id} value={store.id}>
                    {store.name}
                  </option>
                ))}
              </select>
              <span className="navbar-select-arrow" />
            </div>
          )}

          {isAuthenticated && (
            <Link
              to="/settings"
              className="navbar-link navbar-settings-link"
            >
              Settings
            </Link>
          )}

          {isAuthenticated && (
            <button
              onClick={onLogout}
              className="navbar-logout-btn"
            >
              Logout
            </button>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;