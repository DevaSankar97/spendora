import api from './axios';

export const getBudgets = (params) => api.get('/budgets', { params });
export const getBudgetStatus = (params) => api.get('/budgets/status', { params });
export const setBudget = (data) => api.post('/budgets', data);
export const updateBudget = (id, data) => api.put(`/budgets/${id}`, data);
export const deleteBudget = (id) => api.delete(`/budgets/${id}`);
