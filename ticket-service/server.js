const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
const axios = require('axios');
const Ticket = require('./models/Ticket');

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 8081;
const MONGO_URI = process.env.MONGO_URI;
const NOTIFICATION_SERVICE_URL = process.env.NOTIFICATION_SERVICE_URL;
const STAFF_SERVICE_URL = process.env.STAFF_SERVICE_URL || 'http://localhost:8083';

// MongoDB Connection
mongoose.connect(MONGO_URI)
  .then(() => console.log('Ticket Service connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

// Swagger Configuration
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Ticket Management API',
      version: '1.0.0',
      description: 'Microservice for Campus Service Request Tickets',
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

const getAssignmentByTicketId = async (ticketId) => {
  const { data } = await axios.get(`${STAFF_SERVICE_URL}/assignments/ticket/${ticketId}`);
  return data;
};

const getAssignmentsByStaffId = async (staffId) => {
  const { data } = await axios.get(`${STAFF_SERVICE_URL}/assignments/staff/${staffId}`);
  return data;
};

const sendNotification = async (payload) => {
  await axios.post(NOTIFICATION_SERVICE_URL, payload);
};

const validateFeedbackPayload = ({ userId, rating, comment }) => {
  if (!userId || rating === undefined || !comment?.trim()) {
    return { status: 400, body: { message: 'userId, rating, and comment are required' } };
  }

  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return { status: 400, body: { message: 'Invalid user ID format' } };
  }

  const normalizedRating = Number(rating);
  if (!Number.isInteger(normalizedRating) || normalizedRating < 1 || normalizedRating > 5) {
    return { status: 400, body: { message: 'Rating must be an integer between 1 and 5' } };
  }

  return {
    status: 200,
    body: {
      userId,
      rating: normalizedRating,
      comment: comment.trim(),
    },
  };
};

const validateFeedbackAccess = (ticket, userId) => {
  if (ticket.userId !== userId) {
    return { status: 403, body: { message: 'Only the ticket owner can manage feedback' } };
  }

  if (!['Resolved', 'Closed'].includes(ticket.status)) {
    return { status: 400, body: { message: 'Feedback can be managed only for resolved or closed tickets' } };
  }

  return { status: 200 };
};

const notifyAssignedStaffAboutFeedback = async (ticket, rating, actionLabel) => {
  try {
    const assignment = await getAssignmentByTicketId(ticket._id.toString());
    await sendNotification({
      userId: assignment.staffId,
      title: `Feedback ${actionLabel}`,
      message: `Feedback has been ${actionLabel.toLowerCase()} for ticket "${ticket.title}" with a rating of ${rating}/5.`,
      type: 'Feedback',
      relatedTicketId: ticket._id.toString(),
    });
  } catch (notifyError) {
    if (notifyError.response?.status !== 404) {
      console.error(`Failed to send feedback ${actionLabel.toLowerCase()} notification:`, notifyError.message);
    }
  }
};

const buildFeedbackSummary = (tickets) => {
  const ratingBreakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let ratingTotal = 0;
  let latestSubmittedAt = null;

  tickets.forEach((ticket) => {
    const rating = ticket.feedback?.rating;
    if (!rating) {
      return;
    }

    ratingBreakdown[rating] += 1;
    ratingTotal += rating;

    if (!latestSubmittedAt || new Date(ticket.feedback.submittedAt) > new Date(latestSubmittedAt)) {
      latestSubmittedAt = ticket.feedback.submittedAt;
    }
  });

  return {
    totalFeedback: tickets.length,
    averageRating: tickets.length ? Number((ratingTotal / tickets.length).toFixed(2)) : 0,
    ratingBreakdown,
    latestSubmittedAt,
  };
};

const buildFeedbackReport = (tickets) => {
  const byCategory = {};
  const byStatus = {};

  tickets.forEach((ticket) => {
    const categoryKey = ticket.category || 'Unknown';
    const statusKey = ticket.status || 'Unknown';

    if (!byCategory[categoryKey]) {
      byCategory[categoryKey] = { count: 0, averageRating: 0, ratingTotal: 0 };
    }
    if (!byStatus[statusKey]) {
      byStatus[statusKey] = { count: 0, averageRating: 0, ratingTotal: 0 };
    }

    byCategory[categoryKey].count += 1;
    byCategory[categoryKey].ratingTotal += ticket.feedback.rating;
    byStatus[statusKey].count += 1;
    byStatus[statusKey].ratingTotal += ticket.feedback.rating;
  });

  Object.values(byCategory).forEach((entry) => {
    entry.averageRating = Number((entry.ratingTotal / entry.count).toFixed(2));
    delete entry.ratingTotal;
  });

  Object.values(byStatus).forEach((entry) => {
    entry.averageRating = Number((entry.ratingTotal / entry.count).toFixed(2));
    delete entry.ratingTotal;
  });

  return {
    summary: buildFeedbackSummary(tickets),
    byCategory,
    byStatus,
  };
};

const buildFeedbackQuery = async (params) => {
  const query = { feedback: { $ne: null } };

  if (params.userId) {
    if (!mongoose.Types.ObjectId.isValid(params.userId)) {
      return { status: 400, body: { message: 'Invalid user ID format' } };
    }
    query.userId = params.userId;
  }

  if (params.rating !== undefined) {
    const rating = Number(params.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return { status: 400, body: { message: 'Rating must be an integer between 1 and 5' } };
    }
    query['feedback.rating'] = rating;
  }

  if (params.category) {
    query.category = params.category;
  }

  if (params.status) {
    query.status = params.status;
  }

  if (params.staffId) {
    if (!mongoose.Types.ObjectId.isValid(params.staffId)) {
      return { status: 400, body: { message: 'Invalid staff ID format' } };
    }

    try {
      const assignments = await getAssignmentsByStaffId(params.staffId);
      const ticketIds = assignments.map((assignment) => assignment.ticketId);
      query._id = { $in: ticketIds.length ? ticketIds : [] };
    } catch (error) {
      if (error.response?.status) {
        return {
          status: error.response.status,
          body: error.response.data || { message: 'Failed to fetch staff assignments' },
        };
      }

      return { status: 502, body: { message: 'Failed to validate staff assignment service' } };
    }
  }

  return { status: 200, body: query };
};

/**
 * @openapi
 * /:
 *   post:
 *     summary: Create a new ticket
 *     tags: [Tickets]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title: { type: string }
 *               description: { type: string }
 *               category: { type: string }
 *               userId: { type: string }
 *     responses:
 *       201:
 *         description: Ticket created successfully
 */
app.post('/', async (req, res) => {
  try {
    const ticket = new Ticket(req.body);
    await ticket.save();
    res.status(201).json(ticket);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

/**
 * @openapi
 * /:
 *   get:
 *     summary: Get all tickets
 *     tags: [Tickets]
 *     responses:
 *       200:
 *         description: List of all tickets
 */
app.get('/', async (req, res) => {
  try {
    const tickets = await Ticket.find();
    res.status(200).json(tickets);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @openapi
 * /feedback:
 *   get:
 *     summary: List ticket feedback with optional filters
 *     tags: [Tickets]
 *     responses:
 *       200:
 *         description: List of ticket feedback entries
 */
app.get('/feedback', async (req, res) => {
  try {
    const queryResult = await buildFeedbackQuery(req.query);
    if (queryResult.status !== 200) {
      return res.status(queryResult.status).json(queryResult.body);
    }

    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || '20', 10), 1), 100);
    const query = queryResult.body;

    const [items, report, total] = await Promise.all([
      Ticket.find(query)
        .sort({ 'feedback.submittedAt': -1, updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Ticket.find(query).sort({ 'feedback.submittedAt': -1 }),
      Ticket.countDocuments(query),
    ]);

    res.status(200).json({
      items: items.map((ticket) => ({
        ticketId: ticket._id,
        title: ticket.title,
        category: ticket.category,
        status: ticket.status,
        userId: ticket.userId,
        feedback: ticket.feedback,
        createdAt: ticket.createdAt,
        updatedAt: ticket.updatedAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
      summary: buildFeedbackSummary(report),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @openapi
 * /feedback/report:
 *   get:
 *     summary: Get an aggregated feedback report
 *     tags: [Tickets]
 *     responses:
 *       200:
 *         description: Aggregated feedback report
 */
app.get('/feedback/report', async (req, res) => {
  try {
    const queryResult = await buildFeedbackQuery(req.query);
    if (queryResult.status !== 200) {
      return res.status(queryResult.status).json(queryResult.body);
    }

    const tickets = await Ticket.find(queryResult.body).sort({ 'feedback.submittedAt': -1 });
    res.status(200).json(buildFeedbackReport(tickets));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @openapi
 * /{id}:
 *   get:
 *     summary: Get a ticket by ID
 *     tags: [Tickets]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Ticket retrieved successfully
 */
app.get('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid ticket ID format' });
    }

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    res.status(200).json(ticket);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @openapi
 * /{id}/feedback:
 *   get:
 *     summary: Get feedback for a ticket
 *     tags: [Tickets]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Feedback retrieved successfully
 */
app.get('/:id/feedback', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid ticket ID format' });
    }

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    if (!ticket.feedback) {
      return res.status(404).json({ message: 'Feedback not found for this ticket' });
    }

    res.status(200).json({
      ticketId: ticket._id,
      feedback: ticket.feedback,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @openapi
 * /{id}/feedback:
 *   post:
 *     summary: Create feedback for a resolved or closed ticket
 *     tags: [Tickets]
 *     parameters:
 *       - in: path
 *         name: id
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
 *         description: Feedback submitted successfully
 */
app.post('/:id/feedback', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid ticket ID format' });
    }

    const validation = validateFeedbackPayload(req.body);
    if (validation.status !== 200) {
      return res.status(validation.status).json(validation.body);
    }

    const { userId, rating, comment } = validation.body;

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const access = validateFeedbackAccess(ticket, userId);
    if (access.status !== 200) {
      return res.status(access.status).json(access.body);
    }

    if (ticket.feedback) {
      return res.status(409).json({ message: 'Feedback already exists for this ticket' });
    }

    ticket.feedback = {
      userId,
      rating,
      comment,
      submittedAt: new Date(),
    };

    await ticket.save();

    await notifyAssignedStaffAboutFeedback(ticket, rating, 'Submitted');

    res.status(200).json({
      message: 'Feedback submitted successfully',
      feedback: ticket.feedback,
      ticket,
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

/**
 * @openapi
 * /{id}/feedback:
 *   put:
 *     summary: Update feedback for a resolved or closed ticket
 *     tags: [Tickets]
 *     parameters:
 *       - in: path
 *         name: id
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
 *         description: Feedback updated successfully
 */
app.put('/:id/feedback', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid ticket ID format' });
    }

    const validation = validateFeedbackPayload(req.body);
    if (validation.status !== 200) {
      return res.status(validation.status).json(validation.body);
    }

    const { userId, rating, comment } = validation.body;
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const access = validateFeedbackAccess(ticket, userId);
    if (access.status !== 200) {
      return res.status(access.status).json(access.body);
    }

    if (!ticket.feedback) {
      return res.status(404).json({ message: 'Feedback not found for this ticket' });
    }

    ticket.feedback = {
      userId,
      rating,
      comment,
      submittedAt: ticket.feedback.submittedAt || new Date(),
    };

    await ticket.save();
    await notifyAssignedStaffAboutFeedback(ticket, rating, 'Updated');

    res.status(200).json({
      message: 'Feedback updated successfully',
      feedback: ticket.feedback,
      ticket,
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

/**
 * @openapi
 * /{id}/feedback:
 *   delete:
 *     summary: Delete feedback for a ticket
 *     tags: [Tickets]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Feedback deleted successfully
 */
app.delete('/:id/feedback', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid ticket ID format' });
    }

    const { userId } = req.body;
    if (!userId) {
      return res.status(400).json({ message: 'userId is required' });
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: 'Invalid user ID format' });
    }

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const access = validateFeedbackAccess(ticket, userId);
    if (access.status !== 200) {
      return res.status(access.status).json(access.body);
    }

    if (!ticket.feedback) {
      return res.status(404).json({ message: 'Feedback not found for this ticket' });
    }

    ticket.feedback = null;
    await ticket.save();

    res.status(200).json({
      message: 'Feedback deleted successfully',
      ticket,
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

/**
 * @openapi
 * /{id}/status:
 *   put:
 *     summary: Update ticket status
 *     tags: [Tickets]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               status: { type: string, enum: [Open, In-Progress, Resolved, Closed] }
 *     responses:
 *       200:
 *         description: Ticket status updated
 */
app.put('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const ticket = await Ticket.findByIdAndUpdate(req.params.id, { status }, { new: true });
    
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });

    // Notify Notification Service (Fire and Forget for MVP or handle error)
    try {
      await sendNotification({
        userId: ticket.userId,
        title: 'Ticket Status Updated',
        message: `Your ticket "${ticket.title}" status has been updated to ${status}.`,
        type: 'Status Change',
        relatedTicketId: ticket._id.toString(),
      });
    } catch (notifyError) {
      console.error('Failed to send notification:', notifyError.message);
    }

    res.status(200).json(ticket);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Ticket Service running on port ${PORT}`);
  console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
});
