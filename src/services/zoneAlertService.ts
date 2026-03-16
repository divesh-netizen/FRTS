import api from '../config/axios';

class ZoneAlertService {
  async createAlert(payload) {
    const response = await api.post('/api/zones/alerts/', payload);
    return response.data;
  }

  async updateAlert(id, payload) {
    const response = await api.put(`/api/zones/alerts/${id}/`, payload);
    return response.data;
  }

  async getAllAlerts(storeAreaId) {
    if (!storeAreaId) throw new Error("storeAreaId is required");

    const response = await api.get('/api/zones/alerts/', {
      params: { store_area: storeAreaId }
    });

    return response.data;
  }

  async getAlertById(id) {
    const response = await api.get(`/api/zones/alerts/${id}/`);
    return response.data;
  }

  async deleteAlert(id) {
    await api.delete(`/api/zones/alerts/${id}/`);
    return true;
  }
}

export default new ZoneAlertService();