import api from '../config/axios';

class ZoneAlertTemplateService {
  async getAllTemplates() {
    const response = await api.get('/api/zones/alerts/templates/');
    return response.data;
  }
}

export default new ZoneAlertTemplateService();
