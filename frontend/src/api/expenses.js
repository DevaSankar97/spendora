import api from './axios';

export const getExpenses = (params) => api.get('/expenses', { params });
export const getExpense = (id) => api.get(`/expenses/${id}`);
export const createExpense = (data) => {
  const isFormData = data instanceof FormData;
  return api.post('/expenses', data, {
    headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
  });
};
export const updateExpense = (id, data) => {
  const isFormData = data instanceof FormData;
  return api.put(`/expenses/${id}`, data, {
    headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
  });
};
export const deleteExpense = (id) => api.delete(`/expenses/${id}`);
export const getCategories = () => api.get('/categories');
export const createCategory = (data) => api.post('/categories', data);
