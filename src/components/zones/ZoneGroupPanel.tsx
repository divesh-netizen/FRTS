import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const ZoneGroupPanel = ({
  activeTab,
  setActiveTab,
  zones,
  groups,
  selectedZone,
  setSelectedZone,
  highlightedGroup,
  setHighlightedGroup,
  calculatePolygonArea,
  calculatePolygonPerimeter,
  collectLevel4Descendants,
  isGroupingMode,
  setIsGroupingMode,
  setSelectedZonesForGrouping,
  setEditingGroup,
  resetDrawingState,
  startEditingZone,
  deleteZone,
  legendFilterLevel,
  startEditingGroup,
  setShowGroupNamePopup,
  zoneGroupService,
  showSuccess,
  refreshZones,
  imageDimensions,
  zone_grid_lines_ft,
  GRID_SIZE_PX,
  drawingMode,
  isAutoGridMode,
  currentPolygon,
  autoGridArea,
  autoGridEstimate,
  handleZoomOut,
  handleZoomIn,
  handleResetZoom,
  zoomLevel
}) => {
    return (
        <div className="floor-plan-info-panel">
            <div className="zone-details-panel">
                <div className="zone-details-header">
                    <div className="header-tabs">
                        <button
                            className={`tab-btn ${activeTab === 'zones' ? 'active' : ''}`}
                            onClick={() => {
                                setActiveTab('zones');
                                // Reset grouping mode when switching to zones tab
                                if (isGroupingMode) {
                                    setIsGroupingMode(false);
                                    setSelectedZonesForGrouping([]);
                                    setEditingGroup(null);
                                }
                                // Reset drawing state
                                resetDrawingState();
                            }}
                        >
                            Zones <span className="count-badge">{zones.length}</span>
                        </button>
                        <button
                            className={`tab-btn ${activeTab === 'groups' ? 'active' : ''}`}
                            onClick={() => {
                                setActiveTab('groups');
                                // Reset drawing mode when switching to groups tab
                                resetDrawingState();
                            }}
                        >
                            Groups <span className="count-badge">{groups.length}</span>
                        </button>
                    </div>
                </div>

                <div className="tab-content">
                    {activeTab === 'zones' ? (
                        zones.length === 0 ? (
                            <div className="no-zones-message">
                                <h4>No zones created yet</h4>
                                <p>Use the drawing tools above to create your first zone</p>
                            </div>
                        ) : (
                            <div className="zone-list">
                                {zones.map((zone, index) => (
                                    <div
                                        key={zone.id || index}
                                        className={`zone-card ${selectedZone?.id === zone.id ? 'selected' : ''}`}
                                        onClick={() => {
                                            const newSelectedZone = selectedZone?.id === zone.id ? null : zone;
                                            setSelectedZone(newSelectedZone);

                                            // Auto-scroll to expanded card after a short delay
                                            if (newSelectedZone) {
                                                setTimeout(() => {
                                                    const cardElement = document.querySelector(`[data-zone-id="${zone.id}"]`);
                                                    if (cardElement) {
                                                        cardElement.scrollIntoView({
                                                            behavior: 'smooth',
                                                            block: 'nearest',
                                                            inline: 'nearest'
                                                        });
                                                    }
                                                }, 100);
                                            }
                                        }}
                                        data-zone-id={zone.id}
                                    >
                                        <div className="zone-card-header">
                                            <div className="zone-info-main">
                                                <div className="zone-name-section">
                                                    <div className="zone-avatar">{zone.name ? zone.name.charAt(0).toUpperCase() : '?'}</div>
                                                    <div className="zone-name-details">
                                                        <h4 className="zone-name">{zone.name || 'Unnamed Zone'}</h4>
                                                        <span className="zone-id">ID: #{zone.id}</span>
                                                    </div>
                                                </div>

                                                <div className="zone-actions">
                                                    <button className="zone-action-btn zone-edit-btn" onClick={(e) => { e.stopPropagation(); startEditingZone(zone); }} title="Edit Zone">
                                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                            <path d="M15.2322 5.23223L18.7677 8.76777M16.7322 3.73223C17.7085 2.75592 19.2914 2.75592 20.2677 3.73223C21.244 4.70854 21.244 6.29146 20.2677 7.26777L6.5 21.0355H3V17.5355L16.7322 3.73223Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                        </svg>
                                                    </button>
                                                    <button className="zone-action-btn zone-delete-btn" onClick={(e) => { e.stopPropagation(); deleteZone(zone.id); }} title="Delete Zone">
                                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                            <path d="M19 7L18.1327 19.1425C18.0579 20.1891 17.187 21 16.1378 21H7.86224C6.81296 21 5.94208 20.1891 5.86732 19.1425L5 7M10 11V17M14 11V17M15 7V4C15 3.44772 14.5523 3 14 3H10C9.44772 3 9 3.44772 9 4V7M4 7H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                        </svg>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="zone-card-content">
                                            <div className="zone-stats-grid">
                                                <div className="stat-box">
                                                    <div className="stat-info">
                                                        <span className="stat-label">Points</span>
                                                        <span className="stat-value">{zone.geometry?.length || 0}</span>
                                                    </div>
                                                </div>

                                                <div className="stat-box">
                                                    <div className="stat-info">
                                                        <span className="stat-label">Area</span>
                                                        <div className="stat-value-container">
                                                            <span className="stat-value">
                                                                {zone.geometry && zone.geometry.length > 0 ? `${Math.round(calculatePolygonArea(zone.geometry)).toLocaleString()}` : '0'}
                                                            </span>
                                                            <span className="stat-unit">px²</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {selectedZone?.id === zone.id && (
                                                <div className="zone-expanded-details">
                                                    <div className="expanded-stat-row">
                                                        <span className="expanded-label">Perimeter:</span>
                                                        <span className="expanded-value">
                                                            {zone.geometry && zone.geometry.length > 0 ? `${Math.round(calculatePolygonPerimeter(zone.geometry)).toLocaleString()} px` : '0 px'}
                                                        </span>
                                                    </div>
                                                    <div className="expanded-stat-row">
                                                        <span className="expanded-label">Status:</span>
                                                        <span className="expanded-value status-active">Active</span>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )
                    ) : (
                        <>
                            {/* Groups List */}
                            {groups.length === 0 ? (
                                <div className="no-zones-message">
                                    <h4>No groups created yet</h4>
                                    <p>Select zones and create a group to get started</p>
                                </div>
                            ) : (
                                <div className="zone-list">
                                    {groups
                                        .filter(g => !legendFilterLevel || g.level === legendFilterLevel)
                                        .map((group, index) => (
                                            <div key={group.id || index} className={`zone-card ${highlightedGroup?.id === group.id ? 'selected' : ''}`}
                                                onClick={() => {
                                                    const newHighlightedGroup = highlightedGroup?.id === group.id ? null : group;
                                                    setHighlightedGroup(newHighlightedGroup);
                                                    if (newHighlightedGroup) {
                                                        setTimeout(() => {
                                                            const cardElement = document.querySelector(`[data-group-id="${group.id}"]`);
                                                            if (cardElement) {
                                                                cardElement.scrollIntoView({
                                                                    behavior: 'smooth',
                                                                    block: 'nearest',
                                                                    inline: 'nearest'
                                                                });
                                                            }
                                                        }, 100);
                                                    }
                                                }}
                                                onDoubleClick={() => { startEditingGroup(group); setShowGroupNamePopup(true); }}
                                                data-group-id={group.id}
                                            >
                                                <div className="zone-card-header">
                                                    <div className="zone-info-main">
                                                        <div className="zone-name-section">
                                                            <div className={`zone-avatar group-level-${group.level || 1}`}>
                                                                {group.name ? group.name.charAt(0).toUpperCase() : 'G'}
                                                            </div>
                                                            <div className="zone-name-details">
                                                                <h4 className="zone-name">{group.name || 'Unnamed Group'}</h4>
                                                                <span className="zone-id">ID: #{group.id}</span>
                                                            </div>
                                                        </div>
                                                        <div className="zone-actions">
                                                            <button className="zone-action-btn zone-edit-btn" onClick={(e) => { e.stopPropagation(); startEditingGroup(group); }} title="Edit Group">
                                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                                    <path d="M15.2322 5.23223L18.7677 8.76777M16.7322 3.73223C17.7085 2.75592 19.2914 2.75592 20.2677 3.73223C21.244 4.70854 21.244 6.29146 20.2677 7.26777L6.5 21.0355H3V17.5355L16.7322 3.73223Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                                </svg>
                                                            </button>
                                                            <button className="zone-action-btn zone-delete-btn" onClick={(e) => {
                                                                e.stopPropagation();
                                                                if (confirm('Delete this group?')) {
                                                                    zoneGroupService.deleteNode(group.id).then(() => {
                                                                        showSuccess('Group deleted');
                                                                        refreshZones();
                                                                    });
                                                                }
                                                            }} title="Delete Group">
                                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                                    <path d="M19 7L18.1327 19.1425C18.0579 20.1891 17.187 21 16.1378 21H7.86224C6.81296 21 5.94208 20.1891 5.86732 19.1425L5 7M10 11V17M14 11V17M15 7V4C15 3.44772 14.5523 3 14 3H10C9.44772 3 9 3.44772 9 4V7M4 7H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                                </svg>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="zone-card-content">
                                                    <div className="zone-stats-grid">
                                                        <div className="stat-box">
                                                            <div className="stat-info">
                                                                <span className="stat-label">Level</span>
                                                                <span className="stat-value">{group.level || 1}</span>
                                                            </div>
                                                        </div>

                                                        <div className="stat-box">
                                                            <div className="stat-info">
                                                                <span className="stat-label">Zones</span>
                                                                <span className="stat-value">
                                                                    {collectLevel4Descendants(group.id).length}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {highlightedGroup?.id === group.id && (
                                                        <div className="zone-expanded-details">
                                                            <div className="expanded-stat-row">
                                                                <span className="expanded-label">Created:</span>
                                                                <span className="expanded-value">
                                                                    {group.created_at ? new Date(group.created_at).toLocaleDateString() : 'Unknown'}
                                                                </span>
                                                            </div>
                                                            <div className="expanded-stat-row">
                                                                <span className="expanded-label">Status:</span>
                                                                <span className="expanded-value status-active">Active</span>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>

            <div className="zone-info-stats">
                <div className="zone-info-stat">
                    <span>
                        Floor Plan: {imageDimensions.width}×{imageDimensions.height}px,
                        Grid: {zone_grid_lines_ft} ft × {zone_grid_lines_ft} ft
                        ({GRID_SIZE_PX}px × {GRID_SIZE_PX}px)
                    </span>
                </div>

                {drawingMode && (
                    <div className="zone-info-stat">
                        <span>
                            Mode: {drawingMode} {isAutoGridMode ? '(AutoGrid)' : ''} ({currentPolygon.length} points)
                        </span>
                    </div>
                )}

                {autoGridArea && (
                    <div className="zone-info-stat">
                        <span>
                            AutoGrid: {autoGridEstimate.zones} zones ready
                        </span>
                    </div>
                )}
            </div>

            <div className="info-controls">
                <button className="zoom-btn zoom-out" title="Zoom Out" onClick={handleZoomOut} disabled={zoomLevel <= 0.5}>-</button>
                <div className="zoom-level zoom-level-clickable" onClick={handleResetZoom} title="Click to reset zoom">{Math.round(zoomLevel * 100)}%</div>
                <button className="zoom-btn zoom-in" title="Zoom In" onClick={handleZoomIn} disabled={zoomLevel >= 5}>+</button>
            </div>
        </div>
    );
};

export default ZoneGroupPanel;