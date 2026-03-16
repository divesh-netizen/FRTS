import { useEffect, useState } from 'react';
import preferenceService from '../services/preferenceService';
import { showSuccess, showError } from '../services/notificationService';
import { usePreferences } from '../context/PreferencesContext';
import SettingsPreferencesList from '../components/setting/SettingsPreferencesList';

const SETTINGS_UI_STATE_KEY = 'settings_ui_state';

const Settings = () => {
  const [scopes, setScopes] = useState([]);
  const [selectedScope, setSelectedScope] = useState('');
  const [scopeObjects, setScopeObjects] = useState([]);
  const [selectedObjectId, setSelectedObjectId] = useState('');
  const [preferences, setPreferences] = useState([]);
  const [originalPreferences, setOriginalPreferences] = useState([]);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState(null);

  const { refresh } = usePreferences(); //context refresh

  useEffect(() => {
    restoreStateAndLoad();
  }, []);

  const restoreStateAndLoad = async () => {
    try {
      const storedState = localStorage.getItem(SETTINGS_UI_STATE_KEY);
      const restored = storedState ? JSON.parse(storedState) : null;

      const data = await preferenceService.getScopes();
      const scopesList = Array.isArray(data) ? data : [];
      setScopes(scopesList);

      if (restored?.selectedScope) {
        const scopeObj = scopesList.find(s => s.scope === restored.selectedScope);
        if (!scopeObj) return;

        setSelectedScope(scopeObj.scope);
        setScopeObjects(scopeObj.objects || []);

        if (restored.selectedObjectId) {
          setSelectedObjectId(restored.selectedObjectId);
          await loadPreferences(scopeObj.scope, restored.selectedObjectId);
        }
      } else {
        const orgScope = scopesList.find(s => s.scope === 'organization');
        if (orgScope) {
          initializeScope(orgScope);
        }
      }
    } catch {
      showError('Failed to load preference scopes');
    } finally {
      localStorage.removeItem(SETTINGS_UI_STATE_KEY);
    }
  };

  const initializeScope = async (scopeObj) => {
    setSelectedScope(scopeObj.scope);

    const objects = scopeObj.objects || [];
    setScopeObjects(objects);

    if (objects.length > 0) {
      const firstObject = objects[0];
      setSelectedObjectId(firstObject.id);
      await loadPreferences(scopeObj.scope, firstObject.id);
    } else {
      resetPreferences();
    }
  };

  const resetPreferences = () => {
    setPreferences([]);
    setOriginalPreferences([]);
  };

  const loadPreferences = async (scope, objectId) => {
    if (!scope || !objectId) return;

    setLoading(true);
    try {
      const prefs = await preferenceService.getPreferences(scope, objectId);

      const mapped = (prefs || []).map(p => ({
        ...p,
        value: p.overridden_value ?? ''
      }));

      setPreferences(mapped);
      setOriginalPreferences(mapped);
    } catch {
      showError('Failed to load preferences');
    } finally {
      setLoading(false);
    }
  };

  const handleScopeChange = async (scopeValue) => {
    setSelectedScope(scopeValue);
    resetPreferences();

    const scopeObj = scopes.find(s => s.scope === scopeValue);
    const objects = scopeObj?.objects || [];

    setScopeObjects(objects);

    if (objects.length > 0) {
      const firstObject = objects[0];
      setSelectedObjectId(firstObject.id);
      await loadPreferences(scopeValue, firstObject.id);
    } else {
      setSelectedObjectId('');
    }
  };

  const handleObjectChange = async (objectId) => {
    setSelectedObjectId(objectId);
    resetPreferences();
    await loadPreferences(selectedScope, objectId);
  };

  const handleChange = (prefId, value) => {
    setPreferences(prev =>
      prev.map(p =>
        p.id === prefId ? { ...p, value } : p
      )
    );
  };

  const handleCancelRow = (prefId) => {
    const original = originalPreferences.find(p => p.id === prefId);
    if (!original) return;

    setPreferences(prev =>
      prev.map(p =>
        p.id === prefId ? { ...p, value: original.value } : p
      )
    );
  };

  const handleSaveRow = async (pref) => {
    const original = originalPreferences.find(p => p.id === pref.id);
    if (!original || original.value === pref.value) return;

    setSavingId(pref.id);

    try {
      await preferenceService.updatePreference(
        pref.id,
        selectedObjectId,
        pref.value
      );

      showSuccess('Preference updated successfully');

      setOriginalPreferences(prev =>
        prev.map(p =>
          p.id === pref.id ? { ...p, value: pref.value } : p
        )
      );

      if (selectedScope === 'store_area') {
        await refresh();
      }

    } catch {
      showError('Failed to update preference');
    } finally {
      setSavingId(null);
    }
  };

  const renderField = (pref) => {
    if (pref.is_secret) {
      return (
        <input
          type="password"
          className="unified-popup-input"
          value={pref.value}
          placeholder={pref.default_value ? '••••••••' : ''}
          onChange={e => handleChange(pref.id, e.target.value)}
        />
      );
    }

    switch (pref.datatype) {
      case 'boolean':
        return (
          <label className="alz-switch">
            <input
              type="checkbox"
              checked={Boolean(pref.value)}
              onChange={e => handleChange(pref.id, e.target.checked)}
            />
            <span className="alz-slider" />
          </label>
        );

      case 'number':
        return (
          <input
            type="number"
            className="unified-popup-input"
            value={pref.value}
            placeholder={pref.default_value ?? ''}
            onChange={e => handleChange(pref.id, e.target.value)}
          />
        );

      default:
        return (
          <input
            className="unified-popup-input"
            value={pref.value}
            placeholder={pref.default_value ?? ''}
            onChange={e => handleChange(pref.id, e.target.value)}
          />
        );
    }
  };

  return (
    <div className="dashboard-layout settings-page">
      <main className="dashboard-main">
        <div className="settings-bar settings-bar-horizontal">
          <div className="settings-bar-title">Settings</div>

          <div className="settings-bar-controls">
            <div className="settings-control">
              <div className="settings-control-label">Scope</div>
              <div className="unified-select-wrapper">
                <select
                  className="unified-popup-select"
                  value={selectedScope}
                  onChange={e => handleScopeChange(e.target.value)}
                >
                  <option value="" disabled>
                    Select setting type
                  </option>
                  {scopes.map(s => (
                    <option key={s.scope} value={s.scope}>
                      {s.scope.charAt(0).toUpperCase() + s.scope.slice(1)}
                    </option>
                  ))}
                </select>
                <span className="unified-select-arrow" />
              </div>
            </div>

            <div className="settings-control">
              <div className="settings-control-label">Scope Object</div>
              <div className="unified-select-wrapper">
                <select
                  className="unified-popup-select"
                  value={selectedObjectId}
                  onChange={e => handleObjectChange(e.target.value)}
                  disabled={!scopeObjects.length}
                >
                  {scopeObjects.map(obj => (
                    <option key={obj.id} value={obj.id}>
                      {obj.name}
                    </option>
                  ))}
                </select>
                <span className="unified-select-arrow" />
              </div>
            </div>
          </div>
        </div>

        <SettingsPreferencesList
          selectedScope={selectedScope}
          loading={loading}
          preferences={preferences}
          originalPreferences={originalPreferences}
          savingId={savingId}
          renderField={renderField}
          handleSaveRow={handleSaveRow}
          handleCancelRow={handleCancelRow}
        />
      </main>
    </div>
  );
};

export default Settings;
