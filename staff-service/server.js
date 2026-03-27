const express = require('express');
const mongoose = require('mongoose');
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
    const assignment = new StaffAssignment({ ticketId, staffId, staffName });
    await assignment.save();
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

app.listen(PORT, () => {
  console.log(`Staff Service running on port ${PORT}`);
  console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
});
