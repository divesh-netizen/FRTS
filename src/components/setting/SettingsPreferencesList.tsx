import React from 'react';

const SettingsPreferencesList = ({
  selectedScope,
  loading,
  preferences,
  originalPreferences,
  savingId,
  renderField,
  handleSaveRow,
  handleCancelRow
}) => {
  return (
    <>
      {selectedScope && (
        <div className="settings-scope-header">
          {selectedScope.charAt(0).toUpperCase() + selectedScope.slice(1)} Settings
        </div>
      )}

      {loading ? (
        <div className="settings-loading">Loading...</div>
      ) : preferences.length === 0 ? (
        <div className="settings-empty">No settings available</div>
      ) : (
        <div className="settings-list-scroll">
          {preferences.map(pref => {
            const original = originalPreferences.find(
              p => p.id === pref.id
            );
            const isDirty = original && original.value !== pref.value;

            return (
              <div key={pref.id} className="settings-item-grid">
                <div className="settings-item-label">
                  {pref.name}
                  {pref.is_required && <span> *</span>}
                </div>

                <div className="settings-item-field">
                  {renderField(pref)}
                  {pref.description && (
                    <div className="settings-item-description">
                      {pref.description}
                    </div>
                  )}
                </div>

                <div className="settings-item-actions">
                  <button
                    className="settings-icon-btn save"
                    disabled={!isDirty || savingId === pref.id}
                    onClick={() => handleSaveRow(pref)}
                  >
                    ✓
                  </button>

                  <button
                    className="settings-icon-btn cancel"
                    disabled={!isDirty || savingId === pref.id}
                    onClick={() => handleCancelRow(pref.id)}
                  >
                    ×
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
};

export default SettingsPreferencesList;