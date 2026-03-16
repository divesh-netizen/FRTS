import { useEffect, useState } from "react";

const ZoneAlertHistoryPopup = ({
    selectedAlert,
    setShowHistoryPopup,
    expandedTrigger,
    setExpandedTriggerDetails,
    setTriggerHistory,
    setSelectedAlert,
    triggerHistory,
    expandedTriggerDetails,
    toggleTriggerDetails,
    historyLoading,
    handleResolveTrigger,
    loadHistory,
    historyPage,
    getRelativeTime
     }) => {

    return (
        <div className="unified-popup-overlay">
            <div className="unified-popup">
                <div className="unified-popup-header">
                    <div className="unified-popup-header-content">
                        <div className="unified-popup-header-text">
                            {expandedTrigger ? (
                                <h3>
                                    <span className={`alz-trigger-status ${expandedTrigger.status}`}>
                                        {expandedTrigger.status.toUpperCase()}
                                    </span>
                                    {" • "}
                                    Triggered {getRelativeTime(expandedTrigger.created_at)}
                                </h3>
                            ) : (
                                <h3>Alert History - {selectedAlert?.name}</h3>
                            )}
                        </div>

                    </div>

                    <div className="unified-popup-header-actions">
                        <button
                            onClick={() => {
                                setShowHistoryPopup(false);
                                setSelectedAlert(null);
                                setTriggerHistory(null);
                                setExpandedTriggerDetails({});
                            }}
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
                    {historyLoading ? (
                        <div>Loading...</div>
                    ) : !triggerHistory?.results?.length ? (
                        <div>No trigger history found</div>
                    ) : (
                        triggerHistory.results.map((trigger) => {
                            const detail = expandedTriggerDetails[trigger.id];
                            const isExpanded = !!detail;

                            return (
                                <div
                                    key={trigger.id}
                                    className={`alz-trigger-card ${isExpanded ? "expanded" : ""
                                        }`}
                                >
                                    {/* COLLAPSED VIEW */}
                                    {!isExpanded && (
                                        <div className="alz-trigger-header">
                                            <div className="alz-trigger-title">
                                                ID: {trigger.id}
                                            </div>

                                            <button
                                                className="unified-popup-btn unified-popup-btn-action"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    toggleTriggerDetails(trigger.id);
                                                }}
                                            >
                                                Show Details
                                            </button>
                                        </div>
                                    )}

                                    {/* EXPANDED VIEW */}
                                    {isExpanded && (
                                        <div className="alz-trigger-details">

                                            {/* ID */}
                                            <div className="alz-detail-row">
                                                <div className="alz-detail-label">ID</div>
                                                <div className="alz-detail-value">
                                                    {trigger.id}
                                                </div>
                                            </div>

                                            {/* STATUS */}
                                            <div className="alz-detail-row">
                                                <div className="alz-detail-label">Status</div>
                                                <div className="alz-detail-value">
                                                    {trigger.status}
                                                </div>
                                            </div>

                                            {/* CREATED */}
                                            <div className="alz-detail-row">
                                                <div className="alz-detail-label">Created At</div>
                                                <div className="alz-detail-value">
                                                    {trigger.created_at}
                                                </div>
                                            </div>

                                            {/* RESOLVED */}
                                            {trigger.status === "resolved" && (
                                                <div className="alz-detail-row">
                                                    <div className="alz-detail-label">Resolved At</div>
                                                    <div className="alz-detail-value">
                                                        {trigger.resolved_at}
                                                    </div>
                                                </div>
                                            )}

                                            {/* TRIGGER VALUE */}
                                            <div className="alz-detail-row highlight">
                                                <div className="alz-detail-label">Trigger Value</div>
                                                <div className="alz-detail-value large">
                                                    {detail?.trigger_value}
                                                </div>
                                            </div>

                                            {/* CONFIG SNAPSHOT */}
                                            <div className="alz-snapshot-box">
                                                <div className="alz-snapshot-title">
                                                    Trigger Configuration Snapshot
                                                </div>

                                                <div className="alz-snapshot-grid">
                                                    <div className="alz-snapshot-item">
                                                        <span>Threshold</span>
                                                        <strong>
                                                            {
                                                                detail?.trigger_config_snapshot?.threshold
                                                            }
                                                        </strong>
                                                    </div>

                                                    <div className="alz-snapshot-item">
                                                        <span>Cooldown (sec)</span>
                                                        <strong>
                                                            {
                                                                detail?.trigger_config_snapshot?.cooldown_sec
                                                            }
                                                        </strong>
                                                    </div>

                                                    <div className="alz-snapshot-item">
                                                        <span>Duration (sec)</span>
                                                        <strong>
                                                            {
                                                                detail?.trigger_config_snapshot
                                                                    ?.trigger_duration_secs
                                                            }
                                                        </strong>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* ACTIONS */}
                                            <div className="alz-trigger-actions">
                                                {trigger.status === "active" && (
                                                    <button
                                                        className="unified-popup-btn unified-popup-btn-action"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleResolveTrigger(trigger.id);
                                                        }}
                                                    >
                                                        Resolve
                                                    </button>
                                                )}

                                                <button
                                                    className="unified-popup-btn unified-popup-btn-cancel"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        toggleTriggerDetails(trigger.id);
                                                    }}
                                                >
                                                    Hide Details
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>

                {triggerHistory && (
                    <div className="unified-popup-footer">
                        <button
                            disabled={!triggerHistory.previous}
                            onClick={() =>
                                loadHistory(selectedAlert.id, Math.max(1, historyPage - 1))
                            }
                            className="unified-popup-btn unified-popup-btn-cancel"
                        >
                            Previous
                        </button>

                        <button
                            disabled={!triggerHistory.next}
                            onClick={() =>
                                loadHistory(selectedAlert.id, historyPage + 1)
                            }
                            className="unified-popup-btn unified-popup-btn-action"
                        >
                            Next
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ZoneAlertHistoryPopup;