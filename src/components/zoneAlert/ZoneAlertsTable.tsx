import { useState } from 'react';
import zoneAlertService from '../../services/zoneAlertService';

const ZoneAlertsTable = ({
    alerts,
    groupMap,
    templates,
    openEditPopup,
    loadData,
    showSuccess,
    showError,
    openHistoryPopup
}) => {

    const deleteAlert = async (id) => {
        if (!confirm('Delete this alert?')) return;
        try {
          await zoneAlertService.deleteAlert(id);
          showSuccess('Alert deleted successfully');
          loadData();
        } catch (error) {
          showError('Failed to delete alert');
          console.error(error);
        }
      };

    return (
        <div className="alz-alerts-table-wrapper">
            <table className="alz-alerts-table">
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Zone Group</th>
                        <th>Template</th>
                        <th>Active</th>
                        <th>Threshold</th>
                        <th>Trigger</th>
                        <th>Cooldown</th>
                        <th>Actions</th>
                    </tr>
                </thead>

                <tbody>
                    {alerts.length === 0 ? (
                        <tr>
                            <td colSpan="8" className="alz-alerts-empty">
                                No alerts created yet
                            </td>
                        </tr>
                    ) : (
                        alerts.map(alert => (
                            <tr key={alert.id}>
                                <td className="alz-alert-name">{alert.name}</td>
                                <td>
                                    <span className="alz-group-badge">
                                        {groupMap[alert.zone_group_id] || '—'}
                                    </span>
                                </td>
                                <td>{templates.find(t => t.id === alert.template_id)?.name || '—'}</td>
                                <td>
                                    <span
                                        className={`alz-status-badge ${alert.is_active ? 'alz-status-active' : 'alz-status-inactive'
                                            }`}
                                    >
                                        {alert.is_active ? 'Active' : 'Inactive'}
                                    </span>
                                </td>
                                <td>{alert.config?.threshold}</td>
                                <td>{alert.config?.trigger_duration_secs}s</td>
                                <td>{alert.config?.cooldown_sec}s</td>
                                <td>
                                    <div className="alz-alert-actions">
                                        <button
                                            className="alz-icon-btn"
                                            title="View History"
                                            onClick={() => openHistoryPopup(alert)}
                                        >
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                                                <path
                                                    d="M12 8V12L15 15
                                   M21 12C21 16.9706 16.9706 21 12 21
                                   C7.02944 21 3 16.9706 3 12
                                   C3 7.02944 7.02944 3 12 3
                                   C16.9706 3 21 7.02944 21 12Z"
                                                    stroke="currentColor"
                                                    strokeWidth="2"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                />
                                            </svg>
                                        </button>

                                        <button
                                            className="alz-icon-btn alz-zone-edit-btn"
                                            title="Edit Alert"
                                            onClick={() => openEditPopup(alert)}
                                        >
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                                                <path
                                                    d="M15.2322 5.23223L18.7677 8.76777
                                   M16.7322 3.73223
                                   C17.7085 2.75592 19.2914 2.75592 20.2677 3.73223
                                   C21.244 4.70854 21.244 6.29146 20.2677 7.26777
                                   L6.5 21.0355H3V17.5355L16.7322 3.73223Z"
                                                    stroke="currentColor"
                                                    strokeWidth="2"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                />
                                            </svg>
                                        </button>

                                        <button
                                            className="alz-icon-btn alz-zone-delete-btn"
                                            title="Delete Alert"
                                            onClick={() => deleteAlert(alert.id)}
                                        >
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                                                <path
                                                    d="M19 7L18.1327 19.1425
                                   C18.0579 20.1891 17.187 21 16.1378 21
                                   H7.86224C6.81296 21 5.94208 20.1891 5.86732 19.1425
                                   L5 7M10 11V17M14 11V17
                                   M15 7V4C15 3.44772 14.5523 3 14 3
                                   H10C9.44772 3 9 3.44772 9 4V7
                                   M4 7H20"
                                                    stroke="currentColor"
                                                    strokeWidth="2"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                />
                                            </svg>
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
        </div>
    );
};

export default ZoneAlertsTable;