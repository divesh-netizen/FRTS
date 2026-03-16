import React from "react";

const ZoneEditPopup = ({
  editingZone,
  zoneName,
  setZoneName,
  handleEditSubmit,
  handleEditCancel,
  handleRedrawGeometry,
  deleteZone,
  setShowEditPopup,
  setEditingZone,
}) => {

  return (
    <div className="unified-popup-overlay">
          <div className="unified-popup unified-popup-compact">
            <div className="unified-popup-header">
              <div className="unified-popup-header-content">
                <div className="unified-popup-header-text">
                  <h3>Edit Zone: {editingZone?.name}</h3>
                </div>
              </div>
              <div className="unified-popup-header-actions">
                <button
                  onClick={() => {deleteZone(editingZone.id); setShowEditPopup(false); setEditingZone(null);}}
                  className="unified-popup-delete-btn"
                  title="Delete Zone"
                  aria-label="Delete Zone"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M19 7L18.1327 19.1425C18.0579 20.1891 17.187 21 16.1378 21H7.86224C6.81296 21 5.94208 20.1891 5.86732 19.1425L5 7M10 11V17M14 11V17M15 7V4C15 3.44772 14.5523 3 14 3H10C9.44772 3 9 3.44772 9 4V7M4 7H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </button>
                <button
                  onClick={handleEditCancel}
                  className="unified-popup-close-btn"
                  aria-label="Close"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                  </svg>
                </button>
              </div>
            </div>
            <div className="unified-popup-content">
              <div className="unified-popup-form-section">
                <label className="unified-popup-label">Zone Name</label>
                <input
                  type="text"
                  className="unified-popup-input"
                  value={zoneName}
                  onChange={(e) => setZoneName(e.target.value)}
                  placeholder="Enter zone name..."
                  autoComplete="off"
                  autoFocus
                  onKeyDown={(e) => e.key === 'Enter' && handleEditSubmit()}
                />
              </div>

              <div className="unified-popup-form-section">
                <label className="unified-popup-label">Zone Area</label>
                <div className="redraw-section">
                  <p className="redraw-description">Current area has {editingZone?.geometry?.length || 0} points. Want to redraw the zone area?</p>
                  <button onClick={handleRedrawGeometry} className="redraw-btn">Redraw Area</button>
                </div>
              </div>
            </div>
            <div className="unified-popup-footer">
              <button
                onClick={handleEditCancel}
                className="unified-popup-btn unified-popup-btn-cancel"
              >
                Cancel
              </button>
              <button
                onClick={handleEditSubmit}
                className="unified-popup-btn unified-popup-btn-action"
              >
                Update Zone
              </button>
            </div>
          </div>
        </div>
  );
};

export default ZoneEditPopup;