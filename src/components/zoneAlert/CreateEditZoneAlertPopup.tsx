import React from 'react';

const DESTINATION_TYPES = ['email', 'sms', 'whatsapp'];

const CreateEditZoneAlertPopup = ({
  editingAlert,
  form,
  setForm,
  formErrors,
  groups,
  groupLevelFilter,
  setGroupLevelFilter,
  templates,
  onClose,
  onSubmit,
  addDestinationFromInput,
  clampNonNegative
}) => {
  return (
    <div className="unified-popup-overlay">
      <div className="unified-popup">
        <div className="unified-popup-header">
          <div className="unified-popup-header-content">
            <div className="unified-popup-header-text">
              <h3>{editingAlert ? 'Edit Alert' : 'Create Alert'}</h3>
            </div>
          </div>

          <div className="unified-popup-header-actions">
            <button
              onClick={onClose}
              className="unified-popup-close-btn"
              aria-label="Close"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path
                  d="M18 6L6 18M6 6L18 18"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        </div>

        <div className="unified-popup-content">
          <div className="unified-popup-form-section">
            <label className="unified-popup-label">Alert Name</label>
            <input
              className="unified-popup-input"
              value={form.name}
              onChange={(e) =>
                setForm({ ...form, name: e.target.value })
              }
            />
          </div>

          {!editingAlert && (
            <>
              {/* GROUP LEVEL FILTER */}
              <div className="unified-popup-form-section">
                <label className="unified-popup-label">Group Level</label>
                <div className="unified-select-wrapper">
                  <select
                    className="unified-popup-select"
                    value={groupLevelFilter}
                    onChange={(e) => {
                      setGroupLevelFilter(e.target.value);
                      setForm(prev => ({ ...prev, zoneGroupId: '' }));
                    }}
                  >
                    <option value="1">Level 1</option>
                    <option value="2">Level 2</option>
                    <option value="3">Level 3</option>
                  </select>
                  <span className="unified-select-arrow" />
                </div>
              </div>

              {/* ZONE GROUP SELECT */}
              <div className="unified-popup-form-section">
                <label className="unified-popup-label">Zone Group</label>
                <div className="unified-select-wrapper">
                  <select
                    className="unified-popup-select"
                    value={form.zoneGroupId}
                    onChange={(e) =>
                      setForm({ ...form, zoneGroupId: e.target.value })
                    }
                  >
                    <option value="">Select group</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                  <span className="unified-select-arrow" />
                </div>
              </div>
            </>
          )}

          <div className="unified-popup-form-section">
            <label className="unified-popup-label">Template</label>
            <div className="unified-select-wrapper">
              <select
                className="unified-popup-select"
                value={form.templateId}
                onChange={(e) =>
                  setForm({ ...form, templateId: e.target.value })
                }
              >
                <option value="">Select template</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <span className="unified-select-arrow" />
            </div>
          </div>

          <div className="unified-popup-form-section">
            <label className="unified-popup-label">Active</label>
            <label className="alz-switch">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) =>
                  setForm({ ...form, isActive: e.target.checked })
                }
              />
              <span className="alz-slider" />
            </label>
          </div>

          <div className="unified-popup-form-section">
            <label className="unified-popup-label">Threshold</label>
            <input
              className="unified-popup-input"
              type="number"
              min={0}
              step={1}
              value={form.threshold}
              onChange={(e) =>
                setForm({
                  ...form,
                  threshold: clampNonNegative(e.target.value)
                })
              }
            />
          </div>

          <div className="unified-popup-form-section">
            <label className="unified-popup-label">
              Trigger Duration (sec)
            </label>
            <input
              className="unified-popup-input"
              type="number"
              min={0}
              step={1}
              value={form.triggerDuration}
              onChange={(e) =>
                setForm({
                  ...form,
                  triggerDuration: clampNonNegative(e.target.value)
                })
              }
            />
          </div>

          <div className="unified-popup-form-section">
            <label className="unified-popup-label">Cooldown (sec)</label>
            <input
              className="unified-popup-input"
              type="number"
              min={0}
              step={1}
              value={form.cooldown}
              onChange={(e) =>
                setForm({
                  ...form,
                  cooldown: clampNonNegative(e.target.value)
                })
              }
            />
          </div>

          <div className="unified-popup-form-section alz-destination-section">
            <label className="unified-popup-label">Destination</label>

            <div className="alz-destination-row">
              <div style={{ flex: '0 0 120px' }}>
                <div className="unified-select-wrapper">
                  <select
                    className="unified-popup-select"
                    value={form.destinationType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        destinationType: e.target.value
                      })
                    }
                  >
                    {DESTINATION_TYPES.map((d) => (
                      <option key={d} value={d}>
                        {d.toUpperCase()}
                      </option>
                    ))}
                  </select>
                  <span className="unified-select-arrow" />
                </div>
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <input
                  className="unified-popup-input"
                  value={form.destinationValue}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      destinationValue: e.target.value
                    })
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addDestinationFromInput();
                    }
                  }}
                />
              </div>

              <button
                type="button"
                className="alz-destination-add-btn"
                onClick={addDestinationFromInput}
              >
                +
              </button>
            </div>

            {formErrors.destination && (
              <div className="alz-field-error">
                {formErrors.destination}
              </div>
            )}

            <div className="alz-destination-chips">
              {form.destinations.map((d, i) => (
                <div
                  key={`${d.destination_type}-${d.address}-${i}`}
                  className="alz-destination-chip"
                >
                  <span className="alz-destination-type">
                    {d.destination_type.toUpperCase()}
                  </span>
                  <span className="alz-destination-address">
                    {d.address}
                  </span>
                  <button
                    type="button"
                    className="alz-destination-remove"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        destinations: prev.destinations.filter(
                          (_, idx) => idx !== i
                        )
                      }))
                    }
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="unified-popup-footer">
          <button
            className="unified-popup-btn unified-popup-btn-cancel"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="unified-popup-btn unified-popup-btn-action"
            onClick={onSubmit}
          >
            {editingAlert ? 'Update Alert' : 'Create Alert'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateEditZoneAlertPopup;