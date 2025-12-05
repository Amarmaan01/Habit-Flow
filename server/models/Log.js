const mongoose = require('mongoose');

const LogSchema = new mongoose.Schema({
  habit: { type: mongoose.Schema.Types.ObjectId, ref: 'Habit', required: true },
  date: { type: Date, required: true },
  status: { type: String, enum: ['done', 'not_done', 'failed'], default: 'done' },
  progress: { // For quantifiable habits (e.g., 4 out of 8 glasses)
    type: Number,
    default: 1,
  }
});

// Ensure a habit can only be logged once per day
LogSchema.index({ habit: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Log', LogSchema);