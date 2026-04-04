const express = require('express');
const mongoose = require('mongoose');
const axios = require('axios');
const cors = require('cors');
const dotenv = require('dotenv');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
const StaffAssignment = require('./models/StaffAssignment');

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 8083;
const MONGO_URI = process.env.MONGO_URI;
const TICKET_SERVICE_URL = process.env.TICKET_SERVICE_URL || 'http://localhost:8081';
const USER_SERVICE_URL = process.env.USER_SERVICE_URL || 'http://localhost:8082';
const NOTIFICATION_SERVICE_URL = process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:8084/log';

// MongoDB Connection
mongoose.connect(MONGO_URI)
  .then(() => console.log('Staff Service connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

// Swagger Configuration
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Staff Allocation API',
      version: '1.0.0',
      description: 'Microservice for Assigning Service Tasks to Staff',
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

const getTicketById = async (ticketId) => {
  const { data } = await axios.get(`${TICKET_SERVICE_URL}/${ticketId}`);
  return data;
};

const getUserById = async (userId) => {
  const { data } = await axios.get(`${USER_SERVICE_URL}/profile/${userId}`);
  return data;
};

const sendNotification = async (payload) => {
  await axios.post(NOTIFICATION_SERVICE_URL, payload);
};

const notifyAssignmentCreated = async ({ ticket, staffUser }) => {
  await Promise.all([
    sendNotification({
      userId: ticket.userId,
      title: 'Ticket Assigned',
      message: `Your ticket "${ticket.title}" has been assigned to ${staffUser.name}.`,
      type: 'Assignment',
      relatedTicketId: ticket._id.toString(),
    }),
    sendNotification({
      userId: staffUser._id,
      title: 'New Ticket Assignment',
      message: `You have been assigned ticket "${ticket.title}".`,
      type: 'Assignment',
      relatedTicketId: ticket._id.toString(),
    }),
  ]);
};

const notifyAssignmentUpdated = async ({ ticket, previousStaffName, previousStaffId, staffUser }) => {
  const notifications = [
    sendNotification({
      userId: ticket.userId,
      title: 'Ticket Reassigned',
      message: `Your ticket "${ticket.title}" has been reassigned from ${previousStaffName} to ${staffUser.name}.`,
      type: 'Assignment',
      relatedTicketId: ticket._id.toString(),
    }),
    sendNotification({
      userId: staffUser._id,
      title: 'Ticket Assigned',
      message: `You have been assigned ticket "${ticket.title}".`,
      type: 'Assignment',
      relatedTicketId: ticket._id.toString(),
    }),
  ];

  if (previousStaffId && previousStaffId !== staffUser._id.toString()) {
    notifications.push(
      sendNotification({
        userId: previousStaffId,
        title: 'Ticket Reassigned',
        message: `Ticket "${ticket.title}" has been reassigned to ${staffUser.name}.`,
        type: 'Assignment',
        relatedTicketId: ticket._id.toString(),
      })
    );
  }

  await Promise.all(notifications);
};

const notifyAssignmentRemoved = async ({ ticket, assignment }) => {
  await Promise.all([
    sendNotification({
      userId: ticket.userId,
      title: 'Assignment Removed',
      message: `The staff assignment for your ticket "${ticket.title}" has been removed.`,
      type: 'Assignment',
      relatedTicketId: ticket._id.toString(),
    }),
    sendNotification({
      userId: assignment.staffId,
      title: 'Assignment Removed',
      message: `You are no longer assigned to ticket "${ticket.title}".`,
      type: 'Assignment',
      relatedTicketId: ticket._id.toString(),
    }),
  ]);
};

const validateAssignmentPayload = async ({ ticketId, staffId, staffName }, { allowExistingAssignmentId = null } = {}) => {
  if (!ticketId || !staffId || !staffName) {
    return { status: 400, body: { message: 'ticketId, staffId, and staffName are required' } };
  }

  if (!isValidObjectId(ticketId)) {
    return { status: 400, body: { message: 'Invalid ticket ID format' } };
  }

  if (!isValidObjectId(staffId)) {
    return { status: 400, body: { message: 'Invalid staff ID format' } };
  }

  const existingAssignment = await StaffAssignment.findOne({ ticketId });
  if (existingAssignment && existingAssignment._id.toString() !== allowExistingAssignmentId) {
    return {
      status: 409,
      body: { message: 'This ticket is already assigned', assignment: existingAssignment },
    };
  }

  try {
    const [ticket, staffUser] = await Promise.all([getTicketById(ticketId), getUserById(staffId)]);

    if (staffUser.role !== 'Staff') {
      return { status: 400, body: { message: 'Selected user is not a staff member' } };
    }

    if (staffUser.name !== staffName) {
      return { status: 400, body: { message: 'staffName does not match the selected staff member' } };
    }

    if (['Resolved', 'Closed'].includes(ticket.status)) {
      return { status: 400, body: { message: `Cannot assign a ticket with status ${ticket.status}` } };
    }

    return {
      status: 200,
      body: {
        ticket,
        staffUser,
      },
    };
  } catch (error) {
    if (error.response?.status === 404) {
      if (error.config?.url?.includes('/profile/')) {
        return { status: 404, body: { message: 'Staff member not found' } };
      }

      return { status: 404, body: { message: 'Ticket not found' } };
    }

    if (error.response?.status === 400) {
      return { status: 400, body: { message: error.response.data?.message || 'Invalid assignment data' } };
    }

    return { status: 502, body: { message: 'Failed to validate ticket or staff service' } };
  }
};

/**
 * @openapi
 * /assign:
 *   post:
 *     summary: Assign a ticket to staff
 *     tags: [Assignments]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               ticketId: { type: string }
 *               staffId: { type: string }
 *               staffName: { type: string }
 *     responses:
 *       201:
 *         description: Assignment created successfully
 */
app.post('/assign', async (req, res) => {
  try {
    const { ticketId, staffId, staffName } = req.body;
    const validation = await validateAssignmentPayload({ ticketId, staffId, staffName });
    if (validation.status !== 200) {
      return res.status(validation.status).json(validation.body);
    }

    const assignment = new StaffAssignment({
      ticketId,
      staffId,
      staffName: validation.body.staffUser.name,
    });
    await assignment.save();

    try {
      await notifyAssignmentCreated(validation.body);
    } catch (notifyError) {
      console.error('Failed to send assignment notification:', notifyError.message);
    }

    res.status(201).json(assignment);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

/**
 * @openapi
 * /assignments:
 *   get:
 *     summary: Retrieve all staff assignments
 *     tags: [Assignments]
 *     responses:
 *       200:
 *         description: A list of assignment records
 */
app.get('/assignments', async (req, res) => {
  try {
    const assignments = await StaffAssignment.find();
    res.status(200).json(assignments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @openapi
 * /assignments/ticket/{ticketId}:
 *   get:
 *     summary: Retrieve assignment by ticket ID
 *     tags: [Assignments]
 *     parameters:
 *       - in: path
 *         name: ticketId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Assignment found for the ticket
 */
app.get('/assignments/ticket/:ticketId', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.ticketId)) {
      return res.status(400).json({ message: 'Invalid ticket ID format' });
    }

    const assignment = await StaffAssignment.findOne({ ticketId: req.params.ticketId });
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found for this ticket' });
    }

    res.status(200).json(assignment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @openapi
 * /assignments/staff/{staffId}:
 *   get:
 *     summary: Retrieve assignments by staff ID
 *     tags: [Assignments]
 *     parameters:
 *       - in: path
 *         name: staffId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: List of assignments for the staff member
 */
app.get('/assignments/staff/:staffId', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.staffId)) {
      return res.status(400).json({ message: 'Invalid staff ID format' });
    }

    const staffUser = await getUserById(req.params.staffId);
    if (staffUser.role !== 'Staff') {
      return res.status(400).json({ message: 'Selected user is not a staff member' });
    }

    const assignments = await StaffAssignment.find({ staffId: req.params.staffId });
    res.status(200).json(assignments);
  } catch (error) {
    if (error.response?.status === 404) {
      return res.status(404).json({ message: 'Staff member not found' });
    }

    res.status(500).json({ error: error.message });
  }
});

/**
 * @openapi
 * /assignments/{id}:
 *   put:
 *     summary: Update or reassign an existing assignment
 *     tags: [Assignments]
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
 *               staffId: { type: string }
 *               staffName: { type: string }
 *     responses:
 *       200:
 *         description: Assignment updated successfully
 */
app.put('/assignments/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid assignment ID format' });
    }

    const existingAssignment = await StaffAssignment.findById(req.params.id);
    if (!existingAssignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    const { staffId, staffName } = req.body;
    const validation = await validateAssignmentPayload(
      { ticketId: existingAssignment.ticketId, staffId, staffName },
      { allowExistingAssignmentId: existingAssignment._id.toString() }
    );
    if (validation.status !== 200) {
      return res.status(validation.status).json(validation.body);
    }

    const assignment = await StaffAssignment.findByIdAndUpdate(
      req.params.id,
      {
        staffId,
        staffName: validation.body.staffUser.name,
        assignedAt: new Date(),
      },
      { new: true, runValidators: true }
    );

    try {
      await notifyAssignmentUpdated({
        ticket: validation.body.ticket,
        previousStaffName: existingAssignment.staffName,
        previousStaffId: existingAssignment.staffId,
        staffUser: validation.body.staffUser,
      });
    } catch (notifyError) {
      console.error('Failed to send reassignment notification:', notifyError.message);
    }

    res.status(200).json(assignment);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

/**
 * @openapi
 * /assignments/{id}:
 *   delete:
 *     summary: Delete an assignment
 *     tags: [Assignments]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Assignment deleted successfully
 */
app.delete('/assignments/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid assignment ID format' });
    }

    const assignment = await StaffAssignment.findByIdAndDelete(req.params.id);
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    try {
      const ticket = await getTicketById(assignment.ticketId);
      await notifyAssignmentRemoved({ ticket, assignment });
    } catch (notifyError) {
      console.error('Failed to send assignment removal notification:', notifyError.message);
    }

    res.status(200).json({ message: 'Assignment deleted successfully', assignment });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Staff Service running on port ${PORT}`);
  console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
});
