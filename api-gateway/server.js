const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const cors = require('cors');
const morgan = require('morgan');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
app.use(cors());
app.use(morgan('dev'));

const PORT = process.env.PORT || 5000;

// Microservices URLs
const TICKET_SERVICE_URL = process.env.TICKET_SERVICE_URL || 'http://localhost:8081';
const USER_SERVICE_URL = process.env.USER_SERVICE_URL || 'http://localhost:8082';
const STAFF_SERVICE_URL = process.env.STAFF_SERVICE_URL || 'http://localhost:8083';
const NOTIFICATION_SERVICE_URL = process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:8084';

// Proxy Routes
app.use('/api/tickets', createProxyMiddleware({
  target: TICKET_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: {
    '^/api/tickets': '/',
  },
}));

app.use('/api/users', createProxyMiddleware({
  target: USER_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: {
    '^/api/users': '/',
  },
}));

app.use('/api/staff', createProxyMiddleware({
  target: STAFF_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: {
    '^/api/staff': '/',
  },
}));

app.use('/api/notifications', createProxyMiddleware({
  target: NOTIFICATION_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: {
    '^/api/notifications': '/',
  },
}));

// Home route
app.get('/', (req, res) => {
  res.json({
    message: 'Smart Campus API Gateway',
    services: {
      tickets: '/api/tickets',
      users: '/api/users',
      staff: '/api/staff',
      notifications: '/api/notifications'
    }
  });
});

app.listen(PORT, () => {
  console.log(`API Gateway running on port ${PORT}`);
});
