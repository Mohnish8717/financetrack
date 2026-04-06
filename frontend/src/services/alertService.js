import api from './api';

export const alertService = {
  getAlerts: async (params = {}) => {
    const response = await api.get('/alerts', { params });
    return response.data;
  },

  markRead: async (id) => {
    const response = await api.patch(`/alerts/${id}/read`);
    return response.data;
  },

  dismissAlert: async (id) => {
    const response = await api.patch(`/alerts/${id}/dismiss`);
    return response.data;
  },

  getPreferences: async () => {
    const response = await api.get('/alerts/preferences');
    return response.data;
  },

  updatePreferences: async (data) => {
    const response = await api.put('/alerts/preferences', data);
    return response.data;
  }
};
