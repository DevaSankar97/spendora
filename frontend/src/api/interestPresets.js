import api from './axios';

export const getInterestPresets = () => api.get('/interest-presets');
export const createInterestPreset = (data) => api.post('/interest-presets', data);
export const updateInterestPreset = (id, data) => api.put(`/interest-presets/${id}`, data);
export const deleteInterestPreset = (id) => api.delete(`/interest-presets/${id}`);
