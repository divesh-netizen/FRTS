import React from "react";
import zoneGroupService from '../../services/zoneGroupService';
import { showError, showSuccess } from '../../services/notificationService';

const GroupNamePopup = ({
    editingGroup,
    groupName,
    setGroupName,
    groupLevel,
    setGroupLevel,
    groupDrawLevel,
    setGroupDrawLevel,
    selectedZonesForGrouping,
    setShowGroupNamePopup,
    setEditingGroup,
    setSelectedZonesForGrouping,
    setIsGroupingMode,
    resetDrawingState,
    handleUpdateGroup,
    handleCreateGroup,
    refreshZones
}) => {


    return (
        <div className="unified-popup-overlay">
            <div className="unified-popup">
                <div className="unified-popup-header">
                    <div className="unified-popup-header-content">
                        <div className="unified-popup-header-text">
                            <h3>{editingGroup ? `Edit Group: ${editingGroup.name}` : 'Create Zone Group'}</h3>
                        </div>
                    </div>
                    <div className="unified-popup-header-actions">
                        {editingGroup && (
                            <button
                                onClick={() => {
                                    if (confirm('Delete this group?')) {
                                        zoneGroupService.deleteNode(editingGroup.id).then(() => {
                                            showSuccess('Group deleted');
                                            refreshZones();
                                            setShowGroupNamePopup(false);
                                            setEditingGroup(null);
                                            setSelectedZonesForGrouping([]);
                                            setIsGroupingMode(false);
                                            resetDrawingState();
                                        });
                                    }
                                }}
                                className="unified-popup-delete-btn"
                                title="Delete Group"
                                aria-label="Delete Group"
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M19 7L18.1327 19.1425C18.0579 20.1891 17.187 21 16.1378 21H7.86224C6.81296 21 5.94208 20.1891 5.86732 19.1425L5 7M10 11V17M14 11V17M15 7V4C15 3.44772 14.5523 3 14 3H10C9.44772 3 9 3.44772 9 4V7M4 7H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            </button>
                        )}
                        <button
                            onClick={() => {
                                setShowGroupNamePopup(false);
                                setEditingGroup(null);
                                setGroupName('');
                            }}
                            className="unified-popup-close-btn"
                            aria-label="Close"
                        >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                            </svg>
                        </button>
                    </div>
                </div>

                <div className="unified-popup-content">
                    <div className="unified-popup-form-section">
                        <label className="unified-popup-label">Group Name</label>
                        <input
                            type="text"
                            className="unified-popup-input"
                            value={groupName}
                            onChange={(e) => setGroupName(e.target.value)}
                            placeholder="Enter group name..."
                            autoComplete="off"
                            autoFocus
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    editingGroup ? handleUpdateGroup() : handleCreateGroup();
                                }
                            }}
                        />
                    </div>

                    <div className="unified-popup-form-section">
                        <label className="unified-popup-label">Level</label>
                        <select
                            className="unified-popup-select"
                            value={editingGroup ? groupLevel : groupDrawLevel}
                            onChange={(e) => {
                                const newLevel = Number(e.target.value);
                                if (editingGroup) {
                                    setGroupLevel(newLevel);
                                } else {
                                    setGroupDrawLevel(newLevel);
                                }
                            }}
                            disabled={!editingGroup}
                        >
                            {editingGroup ? (
                                <>
                                    <option value={3}>Level 3 (White)</option>
                                    <option value={2}>Level 2 (Pink)</option>
                                    <option value={1}>Level 1 (Purple)</option>
                                </>
                            ) : (
                                <option value={groupDrawLevel}>
                                    Level {groupDrawLevel}
                                </option>
                            )}
                        </select>
                    </div>

                    <div className="unified-popup-form-section">
                        <p style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: '700', color: '#1f2937' }}>
                            Creating group with <strong>{selectedZonesForGrouping.length}</strong> zones:
                        </p>
                        <div className="group-zones-list">{selectedZonesForGrouping.map(zone => <span key={zone.id} className="group-zone-tag">{zone.name}</span>)}</div>
                    </div>
                </div>

                <div className="unified-popup-footer">
                    <button
                        onClick={() => {
                            setShowGroupNamePopup(false);
                            setEditingGroup(null);
                            setGroupName('');
                        }}
                        className="unified-popup-btn unified-popup-btn-cancel"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={editingGroup ? handleUpdateGroup : handleCreateGroup}
                        className="unified-popup-btn unified-popup-btn-action"
                    >
                        {editingGroup ? 'Update Group' : 'Create Group'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default GroupNamePopup;