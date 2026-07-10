import api from './axios';

export const getLoans = (params) => api.get('/loans', { params });
export const getLoanSummary = (params) => api.get('/loans/summary', { params });
export const getLoan = (id) => api.get(`/loans/${id}`);
export const createLoan = (data) => api.post('/loans', data);
export const updateLoan = (id, data) => api.put(`/loans/${id}`, data);
export const deleteLoan = (id) => api.delete(`/loans/${id}`);
export const getLoanPayments = (id) => api.get(`/loans/${id}/payments`);
export const createLoanPayment = (id, data) => api.post(`/loans/${id}/payments`, data);
export const deleteLoanPayment = (id, paymentId) => api.delete(`/loans/${id}/payments/${paymentId}`);
