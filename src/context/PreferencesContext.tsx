import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import PreferencesService from '../services/preferenceService';
import { isAuthenticated } from '../utils/auth';

const PreferencesContext = createContext(null);

export const PreferencesProvider = ({ children }) => {
  const [storeId, setStoreId] = useState(null);
  const [preferences, setPreferences] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadStore = useCallback(async (newStoreId) => {
    if (!newStoreId || !isAuthenticated()) return;

    setLoading(true);

    try {
      const prefs = await PreferencesService.getPreferences('store_area', newStoreId);

      setStoreId(newStoreId);
      setPreferences(prefs);

      // Persist both id and preferences
      localStorage.setItem('active_store_id', newStoreId);
      localStorage.setItem(
        'active_store_preferences',
        JSON.stringify(prefs)
      );
    } catch {
      setPreferences([]);
    }

    setLoading(false);
  }, []);

  const refresh = useCallback(async () => {
    if (!storeId) return;
    await loadStore(storeId);
  }, [storeId, loadStore]);

  useEffect(() => {
    if (!isAuthenticated()) {
      setPreferences([]);
      setStoreId(null);
      setLoading(false);
      localStorage.removeItem('active_store_preferences');
      return;
    }

    const persisted = localStorage.getItem('active_store_id');
    if (persisted) {
      loadStore(persisted);
    } else {
      setLoading(false);
    }
  }, [loadStore]);

  return (
    <PreferencesContext.Provider
      value={{
        storeId,
        preferences,
        loadStore,
        refresh,
        loading
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
};

export const usePreferences = () => useContext(PreferencesContext);
