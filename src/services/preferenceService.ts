import api from '../config/axios';

class PreferenceService {
  async getScopes() {
    const response = await api.get('/api/preferences/scopes');
    return response.data?.data || [];
  }

  async getPreferences(scope, objectId) {
    const response = await api.get(`/api/preferences/${scope}/${objectId}`);
    return response.data?.data || [];
  }

  async updatePreference(preferenceMasterId, objectId, value) {
    const payload = {
      preference_master_id: preferenceMasterId,
      object_id: String(objectId),
      value
    };

    const response = await api.post('/api/preferences/', payload);
    return response.data;
  }

  persistActiveStore(storeId) {
    localStorage.setItem('active_store_id', String(storeId));
  }

  getPersistedStore() {
    return localStorage.getItem('active_store_id');
  }

  clearPersistedStore() {
    localStorage.removeItem('active_store_id');
  }
}

export default new PreferenceService();
