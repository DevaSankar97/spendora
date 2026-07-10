import api from './axios';

export const loginRequest = (payload) => api.post('/auth/login', payload);
export const registerRequest = (payload) => api.post('/auth/register', payload);
export const fetchMe = () => api.get('/auth/me');
export const updateProfile = (payload) => api.put('/auth/profile', payload);
export const changePassword = (payload) => api.put('/auth/profile', payload);
export const verifyEmailRequest = (token) => api.get(`/auth/verify-email/${token}`);
export const resendVerificationRequest = () => api.post('/auth/resend-verification');
export const forgotPasswordRequest = (payload) => api.post('/auth/forgot-password', payload);
export const resetPasswordRequest = (token, payload) => api.post(`/auth/reset-password/${token}`, payload);
