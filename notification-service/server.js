const express = require('express');
const mongoose = require('mongoose');
const axios = require('axios');
const cors = require('cors');
const dotenv = require('dotenv');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
const NotificationLog = require('./models/NotificationLog');

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 8084;
const MONGO_URI = process.env.MONGO_URI;
const USER_SERVICE_URL = process.env.USER_SERVICE_URL || 'http://localhost:8082';
const TICKET_SERVICE_URL = process.env.TICKET_SERVICE_URL || 'http://localhost:8081';

// MongoDB Connection
mongoose.connect(MONGO_URI)
  .then(() => console.log('Notification Service connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

// Swagger Configuration
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Notification API',
      version: '1.0.0',
      description: 'Microservice for Logging and Retrieving Notifications',
    },
    servers: [
      {
        url: `http://localhost:${PORT}`,
      },
    ],
  },
  apis: ['./server.js'],
};

const swaggerDocs = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocs));

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const validateUser = async (userId) => {
  if (!isValidObjectId(userId)) {
    return { status: 400, body: { message: 'Invalid user ID format' } };
  }

  try {
    const { data } = await axios.get(`${USER_SERVICE_URL}/profile/${userId}`);
    return { status: 200, body: data };
  } catch (error) {
    if (error.response?.status === 404) {
      return { status: 404, body: { message: 'User not found' } };
    }

    if (error.response?.status === 400) {
      return { status: 400, body: { message: 'Invalid user ID format' } };
    }

    return { status: 502, body: { message: 'Failed to validate user service' } };
  }
};

const forwardFeedbackSubmission = async (ticketId, payload) => {
  const { data } = await axios.post(`${TICKET_SERVICE_URL}/${ticketId}/feedback`, payload);
  return data;
};

const forwardFeedbackList = async (params) => {
  const { data } = await axios.get(`${TICKET_SERVICE_URL}/feedback`, { params });
  return data;
};

const forwardFeedbackReport = async (params) => {
  const { data } = await axios.get(`${TICKET_SERVICE_URL}/feedback/report`, { params });
  return data;
};

const forwardFeedbackFetch = async (ticketId) => {
  const { data } = await axios.get(`${TICKET_SERVICE_URL}/${ticketId}/feedback`);
  return data;
};

const forwardFeedbackUpdate = async (ticketId, payload) => {
  const { data } = await axios.put(`${TICKET_SERVICE_URL}/${ticketId}/feedback`, payload);
  return data;
};

const forwardFeedbackDelete = async (ticketId, payload) => {
  const { data } = await axios.delete(`${TICKET_SERVICE_URL}/${ticketId}/feedback`, { data: payload });
  return data;
};

/**
 * @openapi
 * /log:
 *   post:
 *     summary: Create a notification log
 *     tags: [Notifications]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId: { type: string }
 *               title: { type: string }
 *               message: { type: string }
 *               type: { type: string, enum: [Status Change, Assignment, Feedback, System Alert] }
 *               relatedTicketId: { type: string }
 *     responses:
 *       201:
 *         description: Notification log created successfully
 */
app.post('/log', async (req, res) => {
  try {
    const { userId, title, message, type, relatedTicketId } = req.body;

    if (!userId || !title || !message || !type) {
      return res.status(400).json({ message: 'userId, title, message, and type are required' });
    }

    if (relatedTicketId && !isValidObjectId(relatedTicketId)) {
      return res.status(400).json({ message: 'Invalid relatedTicketId format' });
    }

    const userValidation = await validateUser(userId);
    if (userValidation.status !== 200) {
      return res.status(userValidation.status).json(userValidation.body);
    }

    const log = new NotificationLog({
      userId,
      title: title.trim(),
      message: message.trim(),
      type,
      relatedTicketId: relatedTicketId || null,
    });
    await log.save();
    res.status(201).json(log);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

/**
 * @openapi
 * /feedback/{ticketId}:
 *   post:
 *     summary: Proxy feedback submission to the ticket service
 *     tags: [Feedback]
 *     parameters:
 *       - in: path
 *         name: ticketId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId: { type: string }
 *               rating: { type: number, minimum: 1, maximum: 5 }
 *               comment: { type: string }
 *     responses:
 *       200:
 *         description: Feedback submitted successfully via proxy
 */
app.post('/feedback/:ticketId', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.ticketId)) {
      return res.status(400).json({ message: 'Invalid ticket ID format' });
    }

    const result = await forwardFeedbackSubmission(req.params.ticketId, req.body);
    res.status(200).json(result);
  } catch (error) {
    if (error.response) {
      return res.status(error.response.status).json(error.response.data);
    }

    res.status(502).json({ message: 'Failed to reach ticket service for feedback submission' });
  }
});

/**
 * @openapi
 * /feedback:
 *   get:
 *     summary: List feedback entries via the ticket service
 *     tags: [Feedback]
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema: { type: string }
 *       - in: query
 *         name: staffId
 *         schema: { type: string }
 *       - in: query
 *         name: rating
 *         schema: { type: integer, minimum: 1, maximum: 5 }
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *       - in: query
 *         name: status
 *         schema: { type: string }
 *       - in: query
 *         name: page
 *         schema: { type: integer, minimum: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 100 }
 *     responses:
 *       200:
 *         description: Filtered feedback list returned successfully
 */
app.get('/feedback', async (req, res) => {
  try {
    const result = await forwardFeedbackList(req.query);
    res.status(200).json(result);
  } catch (error) {
    if (error.response) {
      return res.status(error.response.status).json(error.response.data);
    }

    res.status(502).json({ message: 'Failed to reach ticket service for feedback listing' });
  }
});

/**
 * @openapi
 * /feedback/report:
 *   get:
 *     summary: Get aggregated feedback report via the ticket service
 *     tags: [Feedback]
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema: { type: string }
 *       - in: query
 *         name: staffId
 *         schema: { type: string }
 *       - in: query
 *         name: rating
 *         schema: { type: integer, minimum: 1, maximum: 5 }
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *       - in: query
 *         name: status
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Aggregated feedback report returned successfully
 */
app.get('/feedback/report', async (req, res) => {
  try {
    const result = await forwardFeedbackReport(req.query);
    res.status(200).json(result);
  } catch (error) {
    if (error.response) {
      return res.status(error.response.status).json(error.response.data);
    }

    res.status(502).json({ message: 'Failed to reach ticket service for feedback reporting' });
  }
});

/**
 * @openapi
 * /feedback/{ticketId}:
 *   get:
 *     summary: Get feedback for a ticket via the ticket service
 *     tags: [Feedback]
 *     parameters:
 *       - in: path
 *         name: ticketId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Ticket feedback returned successfully
 */
app.get('/feedback/:ticketId', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.ticketId)) {
      return res.status(400).json({ message: 'Invalid ticket ID format' });
    }

    const result = await forwardFeedbackFetch(req.params.ticketId);
    res.status(200).json(result);
  } catch (error) {
    if (error.response) {
      return res.status(error.response.status).json(error.response.data);
    }

    res.status(502).json({ message: 'Failed to reach ticket service for feedback retrieval' });
  }
});

/**
 * @openapi
 * /feedback/{ticketId}:
 *   put:
 *     summary: Update feedback via the ticket service
 *     tags: [Feedback]
 *     parameters:
 *       - in: path
 *         name: ticketId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId: { type: string }
 *               rating: { type: number, minimum: 1, maximum: 5 }
 *               comment: { type: string }
 *     responses:
 *       200:
 *         description: Feedback updated successfully via proxy
 */
app.put('/feedback/:ticketId', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.ticketId)) {
      return res.status(400).json({ message: 'Invalid ticket ID format' });
    }

    const result = await forwardFeedbackUpdate(req.params.ticketId, req.body);
    res.status(200).json(result);
  } catch (error) {
    if (error.response) {
      return res.status(error.response.status).json(error.response.data);
    }

    res.status(502).json({ message: 'Failed to reach ticket service for feedback update' });
  }
});

/**
 * @openapi
 * /feedback/{ticketId}:
 *   delete:
 *     summary: Delete feedback via the ticket service
 *     tags: [Feedback]
 *     parameters:
 *       - in: path
 *         name: ticketId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId: { type: string }
 *     responses:
 *       200:
 *         description: Feedback deleted successfully via proxy
 */
app.delete('/feedback/:ticketId', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.ticketId)) {
      return res.status(400).json({ message: 'Invalid ticket ID format' });
    }

    const result = await forwardFeedbackDelete(req.params.ticketId, req.body);
    res.status(200).json(result);
  } catch (error) {
    if (error.response) {
      return res.status(error.response.status).json(error.response.data);
    }

    res.status(502).json({ message: 'Failed to reach ticket service for feedback deletion' });
  }
});

/**
 * @openapi
 * /{userId}:
 *   get:
 *     summary: Get user notifications
 *     tags: [Notifications]
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: List of user notifications
 */
app.get('/:userId', async (req, res) => {
  try {
    const userValidation = await validateUser(req.params.userId);
    if (userValidation.status !== 200) {
      return res.status(userValidation.status).json(userValidation.body);
    }

    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || '20', 10), 1), 100);
    const unreadOnly = req.query.unread === 'true';
    const type = req.query.type;

    const query = { userId: req.params.userId };
    if (unreadOnly) {
      query.isRead = false;
    }
    if (type) {
      query.type = type;
    }

    const [logs, total] = await Promise.all([
      NotificationLog.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      NotificationLog.countDocuments(query),
    ]);

    res.status(200).json({
      items: logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
      unreadCount: await NotificationLog.countDocuments({ userId: req.params.userId, isRead: false }),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @openapi
 * /{userId}/read-all:
 *   patch:
 *     summary: Mark all user notifications as read
 *     tags: [Notifications]
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: All notifications marked as read
 */
app.patch('/:userId/read-all', async (req, res) => {
  try {
    const userValidation = await validateUser(req.params.userId);
    if (userValidation.status !== 200) {
      return res.status(userValidation.status).json(userValidation.body);
    }

    const result = await NotificationLog.updateMany(
      { userId: req.params.userId, isRead: false },
      { isRead: true, readAt: new Date() }
    );

    res.status(200).json({ message: 'Notifications marked as read', modifiedCount: result.modifiedCount });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @openapi
 * /notification/{id}/read:
 *   patch:
 *     summary: Mark a notification as read
 *     tags: [Notifications]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Notification marked as read
 */
app.patch('/notification/:id/read', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid notification ID format' });
    }

    const notification = await NotificationLog.findByIdAndUpdate(
      req.params.id,
      { isRead: true, readAt: new Date() },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.status(200).json(notification);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @openapi
 * /notification/{id}:
 *   delete:
 *     summary: Delete a notification
 *     tags: [Notifications]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Notification deleted successfully
 */
app.delete('/notification/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid notification ID format' });
    }

    const notification = await NotificationLog.findByIdAndDelete(req.params.id);
    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.status(200).json({ message: 'Notification deleted successfully', notification });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Notification Service running on port ${PORT}`);
  console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
});
