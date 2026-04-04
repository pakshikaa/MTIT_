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
  createFeedback: (id, feedback) => api.post(`/notifications/feedback/${id}`, feedback),
  listFeedback: (params = {}) => api.get('/notifications/feedback', { params }),
  getFeedbackReport: (params = {}) => api.get('/notifications/feedback/report', { params }),
  getFeedback: (id) => api.get(`/notifications/feedback/${id}`),
  updateFeedback: (id, feedback) => api.put(`/notifications/feedback/${id}`, feedback),
  deleteFeedback: (id, userId) => api.delete(`/notifications/feedback/${id}`, { data: { userId } }),
};

export const staffApi = {
  assign: (assignment) => api.post('/staff/assign', assignment),
  getAllAssignments: () => api.get('/staff/assignments'),
  getByTicket: (ticketId) => api.get(`/staff/assignments/ticket/${ticketId}`),
  getByStaff: (staffId) => api.get(`/staff/assignments/staff/${staffId}`),
  updateAssignment: (id, assignment) => api.put(`/staff/assignments/${id}`, assignment),
  deleteAssignment: (id) => api.delete(`/staff/assignments/${id}`),
};

export const notificationApi = {
  getForUser: (userId, params = {}) => api.get(`/notifications/${userId}`, { params }),
  markRead: (id) => api.patch(`/notifications/notification/${id}/read`),
  markAllRead: (userId) => api.patch(`/notifications/${userId}/read-all`),
  delete: (id) => api.delete(`/notifications/notification/${id}`),
};

export default api;
