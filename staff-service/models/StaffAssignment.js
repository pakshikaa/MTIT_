const mongoose = require('mongoose');

const staffAssignmentSchema = new mongoose.Schema({
  ticketId: { type: String, required: true, unique: true },
  staffId: { type: String, required: true },
  staffName: { type: String, required: true },
  assignedAt: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('StaffAssignment', staffAssignmentSchema);
