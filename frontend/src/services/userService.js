import api from './api';

export const userService = {
  getFamilyMembers: async () => {
    const response = await api.get('/users/family-members');
    return response.data;
  },

  inviteMember: async (data) => {
    const response = await api.post('/users/invite', data);
    return response.data;
  },

  updateRole: async (userId, role) => {
    const response = await api.patch(`/users/${userId}/role`, { role });
    return response.data;
  },

  searchUsers: async (query) => {
    const response = await api.get(`/users/search?q=${encodeURIComponent(query)}`);
    return response.data;
  },

  getInvitations: async () => {
    const response = await api.get('/users/invitations');
    return response.data;
  },

  rejectInvitation: async (invitationId) => {
    const response = await api.post(`/users/invitations/${invitationId}/reject`);
    return response.data;
  },

  withdrawFromFamily: async () => {
    const response = await api.post('/users/withdraw');
    return response.data;
  },

  getProfile: async () => {
    const response = await api.get('/users/profile');
    return response.data;
  }
};
