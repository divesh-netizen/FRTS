import React from "react";

const ZoneNamePopup = ({
  editMode,
  editingZone,
  zoneName,
  setZoneName,
  setDrawingMode,
  setCurrentPolygon,
  setIsDrawingShape,
  setShapeStart,
  setShapeEnd,
  handleNameSubmit,
  handleNameCancel,
  handleGeometryEditCancel,
  setShowNamePopup,
}) => {

  return (
    <div className="unified-popup-overlay">
          <div className="unified-popup unified-popup-compact">
            <div className="unified-popup-header">
              <div className="unified-popup-header-content">
                <div className="unified-popup-header-text">
                  <h3>{editMode === 'geometry' ? `Choose Drawing Method for ${editingZone?.name}` : 'Name Your Zone'}</h3>
                </div>
              </div>
              <div className="unified-popup-header-actions">
                <button
                  onClick={editMode === 'geometry' ? handleGeometryEditCancel : handleNameCancel}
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
              {editMode === 'geometry' ? (
                <div className="drawing-method-selection">
                  <p>How would you like to redraw this zone?</p>
                  <div className="drawing-methods">
                    <button className="method-btn" onClick={() => { setDrawingMode('freestyle'); setCurrentPolygon([]); setShowNamePopup(false); }}>Freestyle</button>
                    <button className="method-btn" onClick={() => { setDrawingMode('rectangle'); setIsDrawingShape(false); setShapeStart(null); setShapeEnd(null); setShowNamePopup(false); }}>Rectangle</button>
                    <button className="method-btn" onClick={() => { setDrawingMode('square'); setIsDrawingShape(false); setShapeStart(null); setShapeEnd(null); setShowNamePopup(false); }}>Square</button>
                  </div>
                </div>
              ) : (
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
                    onKeyDown={(e) => e.key === 'Enter' && handleNameSubmit()}
                  />
                </div>
              )}
            </div>
            <div className="unified-popup-footer">
              <button
                onClick={editMode === 'geometry' ? handleGeometryEditCancel : handleNameCancel}
                className="unified-popup-btn unified-popup-btn-cancel"
              >
                Cancel
              </button>
              {editMode !== 'geometry' && (
                <button
                  onClick={handleNameSubmit}
                  className="unified-popup-btn unified-popup-btn-action"
                >
                  Create Zone
                </button>
              )}
            </div>
          </div>
        </div>
  );
};

export default ZoneNamePopup;