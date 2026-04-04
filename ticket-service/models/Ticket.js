const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true, trim: true, maxlength: 500 },
  submittedAt: { type: Date, default: Date.now },
}, { _id: false });

const ticketSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  category: { type: String, required: true },
  status: { 
    type: String, 
    enum: ['Open', 'In-Progress', 'Resolved', 'Closed'], 
    default: 'Open' 
  },
  userId: { type: String, required: true }, // Student who created the ticket
  feedback: { type: feedbackSchema, default: null },
}, { timestamps: true });

module.exports = mongoose.model('Ticket', ticketSchema);
