import api from './axios';

export const getSplitExpenses = (params) => api.get('/split-expenses', { params });
export const getSplitExpenseSummary = () => api.get('/split-expenses/summary');
export const getSplitExpense = (id) => api.get(`/split-expenses/${id}`);
export const createSplitExpense = (data) => api.post('/split-expenses', data);
export const updateSplitExpense = (id, data) => api.put(`/split-expenses/${id}`, data);
export const deleteSplitExpense = (id) => api.delete(`/split-expenses/${id}`);
export const getSplitExpensePayments = (id) => api.get(`/split-expenses/${id}/payments`);
export const createSplitExpensePayment = (id, data) => api.post(`/split-expenses/${id}/payments`, data);
export const deleteSplitExpensePayment = (id, paymentId) => api.delete(`/split-expenses/${id}/payments/${paymentId}`);
