import axios from 'axios';

const api = axios.create({
  baseURL: '/api', // Proxied by Vite to http://localhost:5000
});

export const authApi = {
  login: (credentials) => api.post('/users/login', credentials),
  register: (userData) => api.post('/users/register', userData),
  getProfile: (id) => api.get(`/users/profile/${id}`),
  getAllUsers: () => api.get('/users/profile/all'),
};

export const ticketApi = {
  create: (ticketData) => api.post('/tickets', ticketData),
  getAll: () => api.get('/tickets'),
  updateStatus: (id, status) => api.put(`/tickets/${id}/status`, { status }),
};

export const staffApi = {
  assign: (assignment) => api.post('/staff/assign', assignment),
  getAllAssignments: () => api.get('/staff/assignments'),
};

export const notificationApi = {
  getForUser: (userId) => api.get(`/notifications/${userId}`),
};

export default api;
