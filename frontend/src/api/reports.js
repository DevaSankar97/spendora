import api from './axios';

export const getReport = (params) => api.get('/reports/summary', { params });
export const exportCsv = (params) =>
  api.get('/reports/export/csv', { params, responseType: 'blob' });
export const getDashboardSummary = () => api.get('/reports/dashboard');
