import api from '../config/axios';

class ZoneAlertsHistory {
  async getTriggers(alertId, page = 1, pageSize = 10) {
    const response = await api.get(
      `/api/zones/alerts/triggers/?alert_id=${alertId}&page=${page}&page_size=${pageSize}`
    );
    return response.data;
  }

  async getTriggerDetail(triggerId) {
    const response = await api.get(
      `/api/zones/alerts/triggers/${triggerId}/`
    );
    return response.data;
  }

  async resolveTrigger(triggerId) {
    const response = await api.put(
      `/api/zones/alerts/triggers/${triggerId}/`,
      { status: 'resolved' }
    );
    return response.data;
  }
}

export default new ZoneAlertsHistory();
