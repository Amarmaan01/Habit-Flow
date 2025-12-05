const express = require('express');
const router = express.Router();
const {
  getHabits,
  addHabit,
  archiveHabit, // Changed from deleteHabit
  logHabit,
  getHabitLogs,
  getHabitStreaks,
  getAnalyticsData, // New
  subscribeToPush, // New
} = require('../controllers/habitController');
const { protect } = require('../middleware/authMiddleware');

router.route('/').get(protect, getHabits).post(protect, addHabit);
router.route('/analytics').get(protect, getAnalyticsData);
router.route('/subscribe').post(protect, subscribeToPush);

router.route('/:id').put(protect, archiveHabit); // Changed from DELETE to PUT
router.route('/:id/logs').post(protect, logHabit).get(protect, getHabitLogs);
router.route('/:id/streaks').get(protect, getHabitStreaks);

module.exports = router;