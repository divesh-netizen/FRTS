import api from '../config/axios';

const closePolygon = (coords) => {
  if (!coords || coords.length < 3) return coords;

  const first = coords[0];
  const last = coords[coords.length - 1];

  if (first[0] !== last[0] || first[1] !== last[1]) {
    return [...coords, first];
  }

  return coords;
};

class ZoneGroupService {

  async getAll(storeAreaId) {
    if (!storeAreaId) throw new Error("storeAreaId is required");

    const response = await api.get('/api/zones/groups/', {
      params: { store_area: storeAreaId }
    });

    return response.data;
  }

  async getById(id) {
    const response = await api.get(`/api/zones/groups/${id}/`);
    return response.data;
  }

  async createNode({ name, level, polygon = null, childGroupIds = [], storeAreaId }) {
    if (!storeAreaId) throw new Error("storeAreaId is required");

    const payload = {
      name,
      level: Number(level),
      store_area_id: storeAreaId
    };

    if (Number(level) === 4) {
      payload.polygon = closePolygon(polygon);
    } else {
      payload.child_group_ids = childGroupIds;
    }

    const response = await api.post('/api/zones/groups/', payload);

    return response.data;
  }

  async updateNode(id, { name, level, polygon = null, childGroupIds = null }) {
    const payload = {};

    if (name !== undefined) {
      payload.name = name;
    }

    if (Number(level) === 4) {
      if (polygon && polygon.length > 0) {
        payload.polygon = closePolygon(polygon);
      }
    } else {
      if (Array.isArray(childGroupIds)) {
        payload.child_group_ids = childGroupIds;
      }
    }

    const response = await api.put(`/api/zones/groups/${id}/`, payload);

    return response.data;
  }

  async deleteNode(id) {
    await api.delete(`/api/zones/groups/${id}/`);
    return true;
  }
}

export default new ZoneGroupService();