import api from './api';

export const sharedExpenseService = {
  getSharedExpenses: async () => {
    const response = await api.get('/shared-expenses');
    return response.data;
  },

  createSharedExpense: async (data) => {
    const response = await api.post('/shared-expenses', data);
    return response.data;
  },

  getBalances: async () => {
    const response = await api.get('/shared-expenses/balances');
    return response.data;
  },

  getSettlements: async () => {
    const response = await api.get('/shared-expenses/settlements');
    return response.data;
  },

  paySettlement: async (id) => {
    const response = await api.patch(`/shared-expenses/settlements/${id}/pay`);
    return response.data;
  }
};
