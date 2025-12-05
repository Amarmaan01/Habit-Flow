const mongoose = require('mongoose');

const HabitSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  time: { type: String, enum: ['Morning', 'Afternoon', 'Night', 'Anytime'], default: 'Anytime' },
  type: {
    type: String,
    enum: ['classic', 'quantifiable', 'negative'],
    default: 'classic',
  },
  goal: { // For quantifiable habits (e.g., drink 8 glasses of water)
    type: Number,
    default: 1,
  },
  archived: { // To archive habits instead of deleting
    type: Boolean,
    default: false,
  },
}, { timestamps: true });

module.exports = mongoose.model('Habit', HabitSchema);