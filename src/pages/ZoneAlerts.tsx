import { useEffect, useMemo, useState } from 'react';
import zoneAlertService from '../services/zoneAlertService';
import zoneGroupService from '../services/zoneGroupService';
import zoneAlertTemplateService from '../services/zoneAlertTemplateService';
import { showError, showSuccess } from '../services/notificationService';
import zoneAlertsHistory from '../services/zoneAlertsHistory';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import CreateEditZoneAlertPopup from '../components/zoneAlert/CreateEditZoneAlertPopup';
import ZoneAlertsTable from '../components/zoneAlert/ZoneAlertsTable';
import ZoneAlertHistoryPopup from '../components/zoneAlert/ZoneAlertHistoryPopup';
import { usePreferences } from '../context/PreferencesContext';

dayjs.extend(relativeTime);

const DESTINATION_TYPES = ['email', 'sms', 'whatsapp'];

const ZoneAlerts = () => {
  const { storeId: storeAreaId } = usePreferences();

  const [alerts, setAlerts] = useState([]);
  const [groups, setGroups] = useState([]);
  const [templates, setTemplates] = useState([]);

  const [showPopup, setShowPopup] = useState(false);
  const [editingAlert, setEditingAlert] = useState(null);

  const [form, setForm] = useState({
    name: '',
    zoneGroupId: '',
    templateId: '',
    threshold: '',
    triggerDuration: '',
    cooldown: '',
    isActive: true,
    destinationType: 'email',
    destinationValue: '',
    destinations: []
  });

  const [formErrors, setFormErrors] = useState({
    destination: ''
  });

  const [showHistoryPopup, setShowHistoryPopup] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [triggerHistory, setTriggerHistory] = useState(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLoading, setHistoryLoading] = useState(false);

  const getRelativeTime = (date) => {
    return dayjs(date).fromNow();
  };

  const [groupLevelFilter, setGroupLevelFilter] = useState('3');

  const filteredGroups = useMemo(() => {
    const base = groups.filter(g => String(g.level) !== "4");

    if (!groupLevelFilter) return base;

    return base.filter(g => String(g.level) === String(groupLevelFilter));
  }, [groups, groupLevelFilter]);

  const [expandedTriggerDetails, setExpandedTriggerDetails] = useState({});
  const [detailLoadingId, setDetailLoadingId] = useState(null);

  const loadData = async () => {
    if (!storeAreaId) {
      console.warn('No store area ID available');
      return;
    }

    try {
      const [alertsData, groupsData, templatesData] = await Promise.all([
        zoneAlertService.getAllAlerts(storeAreaId),
        zoneGroupService.getAll(storeAreaId),
        zoneAlertTemplateService.getAllTemplates()
      ]);

      setAlerts(alertsData || []);
      setGroups(groupsData || []);
      setTemplates(templatesData || []);
    } catch (error) {
      showError('Failed to load zone alerts');
      console.error(error);
    }
  };

  useEffect(() => {
    loadData();
  }, [storeAreaId]);

  const groupMap = useMemo(() => {
    const map = {};
    groups.forEach(g => {
      map[g.id] = g.name;
    });
    return map;
  }, [groups]);

  const openCreatePopup = () => {
    setEditingAlert(null);

    setForm({
      name: '',
      zoneGroupId: '',
      templateId: '',
      threshold: '',
      triggerDuration: '',
      cooldown: '',
      isActive: true,
      destinationType: 'email',
      destinationValue: '',
      destinations: []
    });

    setFormErrors({ destination: '' });
    setShowPopup(true);
  };

  const openEditPopup = (alert) => {
    const dests = Array.isArray(alert.destinations)
      ? alert.destinations.map(d => ({
        destination_type: d.destination_type,
        address: d.address
      }))
      : [];

    setEditingAlert(alert);

    setForm({
      name: alert.name || '',
      zoneGroupId: alert.zone_group_id,
      templateId: alert.template_id,
      threshold: alert.config?.threshold ?? '',
      triggerDuration: alert.config?.trigger_duration_secs ?? '',
      cooldown: alert.config?.cooldown_sec ?? '',
      isActive: Boolean(alert.is_active),
      destinationType: dests[0]?.destination_type || 'email',
      destinationValue: '',
      destinations: dests
    });

    setFormErrors({ destination: '' });
    setShowPopup(true);
  };

  const closePopup = () => {
    setShowPopup(false);
    setEditingAlert(null);
  };

  const isValidEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const isValidPhone = (v) => /^\+?[0-9\s\-]{7,15}$/.test(v);

  const addDestinationFromInput = () => {
    const raw = form.destinationValue.trim();
    if (!raw) return;

    if (form.destinationType === 'email' && !isValidEmail(raw)) {
      setFormErrors({ destination: 'Enter a valid email' });
      return;
    }

    if (form.destinationType !== 'email' && !isValidPhone(raw)) {
      setFormErrors({ destination: 'Enter a valid phone number' });
      return;
    }

    const normalized = form.destinationType === 'email' ? raw.toLowerCase() : raw;

    const exists = form.destinations.some(
      d => d.destination_type === form.destinationType && d.address === normalized
    );

    if (exists) {
      setFormErrors({ destination: 'Destination already added' });
      return;
    }

    setForm(prev => ({
      ...prev,
      destinations: [
        ...prev.destinations,
        { destination_type: prev.destinationType, address: normalized }
      ],
      destinationValue: ''
    }));

    setFormErrors({ destination: '' });
  };

  const clampNonNegative = (value) => {
    if (value === '') return '';
    const num = Number(value);
    if (isNaN(num) || num < 0) return 0;
    return num;
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) return showError('Alert name is required');
    if (!editingAlert && !form.zoneGroupId) return showError('Zone group is required');
    if (!form.templateId) return showError('Template is required');
    if (form.destinations.length === 0) return showError('At least one destination is required');

    const payload = {
      name: form.name.trim(),
      template_id: Number(form.templateId),
      zone_group_id: Number(form.zoneGroupId),
      is_active: Boolean(form.isActive),
      config: {
        threshold: Number(form.threshold),
        trigger_duration_secs: Number(form.triggerDuration),
        cooldown_sec: Number(form.cooldown)
      },
      destinations: form.destinations
    };

    try {
      if (editingAlert) {
        await zoneAlertService.updateAlert(editingAlert.id, payload);
        showSuccess('Alert updated successfully');
      } else {
        await zoneAlertService.createAlert(payload);
        showSuccess('Alert created successfully');
      }

      closePopup();
      loadData();
    } catch (error) {
      console.error("BACKEND ERROR:", error.response?.data);

      showError(
        error.response?.data
          ? JSON.stringify(error.response.data)
          : "Failed to save alert"
      );
    }
  };

  const openHistoryPopup = async (alert) => {
    setSelectedAlert(alert);
    setHistoryPage(1);
    setShowHistoryPopup(true);
    await loadHistory(alert.id, 1);
  };

  const loadHistory = async (alertId, page = 1) => {
    try {
      setHistoryLoading(true);
      const data = await zoneAlertsHistory.getTriggers(alertId, page, 100);
      setTriggerHistory(data);
      setHistoryPage(page);
    } catch (error) {
      showError('Failed to load alert history');
      console.error(error);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleResolveTrigger = async (triggerId) => {
    try {
      await zoneAlertsHistory.resolveTrigger(triggerId);
      showSuccess('Trigger resolved successfully');

      if (selectedAlert?.id) {
        await loadHistory(selectedAlert.id, historyPage);
      }
    } catch (error) {
      showError('Failed to resolve trigger');
      console.error(error);
    }
  };

  const toggleTriggerDetails = async (triggerId) => {
    if (expandedTriggerDetails[triggerId]) {
      const copy = { ...expandedTriggerDetails };
      delete copy[triggerId];
      setExpandedTriggerDetails(copy);
      return;
    }

    try {
      setDetailLoadingId(triggerId);
      const detail = await zoneAlertsHistory.getTriggerDetail(triggerId);
      setExpandedTriggerDetails(prev => ({ ...prev, [triggerId]: detail }));
    } catch (error) {
      showError('Failed to load trigger details');
      console.error(error);
    } finally {
      setDetailLoadingId(null);
    }
  };

  const expandedTriggerId = Object.keys(expandedTriggerDetails)[0];

  const expandedTrigger =
    expandedTriggerId &&
    triggerHistory?.results?.find(
      (t) => String(t.id) === String(expandedTriggerId)
    );

  return (
    <div className="dashboard-layout alz-zone-alerts-page">
      <main className="dashboard-main">
        <div className="alz-alerts-card">
          <div className="alz-alerts-header">
            <h2>Zone Alerts</h2>

            <button
              className="zone-btn zone-btn-primary"
              onClick={openCreatePopup}
            >
              + Create Alert
            </button>
          </div>

          <ZoneAlertsTable
            alerts={alerts}
            groupMap={groupMap}
            templates={templates}
            openEditPopup={openEditPopup}
            showError={showError}
            loadData={loadData}
            showSuccess={showSuccess}
            openHistoryPopup={openHistoryPopup}
          />
        </div>
      </main>

      {showPopup && (
        <CreateEditZoneAlertPopup
          editingAlert={editingAlert}
          form={form}
          setForm={setForm}
          formErrors={formErrors}
          groups={filteredGroups}
          groupLevelFilter={groupLevelFilter}
          setGroupLevelFilter={setGroupLevelFilter}
          templates={templates}
          onClose={closePopup}
          onSubmit={handleSubmit}
          addDestinationFromInput={addDestinationFromInput}
          clampNonNegative={clampNonNegative}
        />
      )}

      {showHistoryPopup && (
        <ZoneAlertHistoryPopup
          selectedAlert={selectedAlert}
          setShowHistoryPopup={setShowHistoryPopup}
          expandedTrigger={expandedTrigger}
          setExpandedTriggerDetails={setExpandedTriggerDetails}
          setTriggerHistory={setTriggerHistory}
          setSelectedAlert={setSelectedAlert}
          triggerHistory={triggerHistory}
          expandedTriggerDetails={expandedTriggerDetails}
          toggleTriggerDetails={toggleTriggerDetails}
          historyLoading={historyLoading}
          handleResolveTrigger={handleResolveTrigger}
          loadHistory={loadHistory}
          historyPage={historyPage}
          getRelativeTime={getRelativeTime}
        />
      )}
    </div>
  );
};

export default ZoneAlerts;