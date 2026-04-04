const mongoose = require('mongoose');

const notificationLogSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  title: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true, maxlength: 500 },
  type: {
    type: String,
    required: true,
    enum: ['Status Change', 'Assignment', 'Feedback', 'System Alert'],
  },
  relatedTicketId: { type: String, default: null },
  isRead: { type: Boolean, default: false },
  readAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('NotificationLog', notificationLogSchema);
