const Habit = require('../models/Habit');
const Log = require('../models/Log');
const User = require('../models/User');
const webpush = require('web-push');

// Helper to get a date as a YYYY-MM-DD string in UTC
const toYYYYMMDD = (date) => {
    return new Date(date.getTime() - (date.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
};

// @desc    Get all active habits for a user
const getHabits = async (req, res) => {
  const habits = await Habit.find({ user: req.user.id, archived: false });
  res.json(habits);
};

// @desc    Add a new habit
const addHabit = async (req, res) => {
  const { name, time, type, goal } = req.body;
  const habit = new Habit({
    user: req.user.id,
    name,
    time,
    type,
    goal: type === 'quantifiable' ? goal : 1,
  });
  const createdHabit = await habit.save();
  res.status(201).json(createdHabit);
};

// @desc    Archive a habit
const archiveHabit = async (req, res) => {
  const habit = await Habit.findById(req.params.id);
  if (habit && habit.user.toString() === req.user.id.toString()) {
    habit.archived = true;
    await habit.save();
    res.json({ message: 'Habit archived' });
  } else {
    res.status(404).json({ message: 'Habit not found or user not authorized' });
  }
};

// @desc    Log a habit for a specific date
const logHabit = async (req, res) => {
    const { date, value } = req.body; // value is for quantifiable habits
    const habitId = req.params.id;
    const habit = await Habit.findById(habitId);
    if (!habit) return res.status(404).json({ message: 'Habit not found' });

    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);

    let existingLog = await Log.findOne({ habit: habitId, date: startOfDay });

    if (habit.type === 'classic') {
        if (existingLog) {
            await Log.findByIdAndRemove(existingLog._id);
            res.status(200).json({ message: 'Log removed' });
        } else {
            const newLog = new Log({ habit: habitId, date: startOfDay, status: 'done' });
            await newLog.save();
            res.status(201).json(newLog);
        }
    } else if (habit.type === 'quantifiable') {
        if (existingLog) {
            existingLog.progress += value; // Increment progress
            if (existingLog.progress >= habit.goal) {
                existingLog.status = 'done';
            }
            await existingLog.save();
            res.status(200).json(existingLog);
        } else {
            const newLog = new Log({
                habit: habitId,
                date: startOfDay,
                progress: value,
                status: value >= habit.goal ? 'done' : 'not_done'
            });
            await newLog.save();
            res.status(201).json(newLog);
        }
    } else if (habit.type === 'negative') {
        // Logging a negative habit means a failure
        const newLog = new Log({ habit: habitId, date: startOfDay, status: 'failed' });
        await newLog.save();
        res.status(201).json(newLog);
    }
};


// @desc    Get all logs for a habit
const getHabitLogs = async (req, res) => {
    const logs = await Log.find({ habit: req.params.id }).sort({ date: -1 });
    res.json(logs); // Send full log object now
};

// @desc    Calculate and get current and best streaks for a habit
const getHabitStreaks = async (req, res) => {
    const logs = await Log.find({ habit: req.params.id, status: 'done' }).sort({ date: 'asc' });
    
    if (logs.length === 0) {
        return res.json({ currentStreak: 0, bestStreak: 0 });
    }

    const dates = logs.map(log => log.date);
    let bestStreak = 0;
    let tempStreak = 1;
    if (dates.length > 0) {
        bestStreak = 1;
        for (let i = 1; i < dates.length; i++) {
            const day_ms = 24 * 60 * 60 * 1000;
            if (dates[i].getTime() - dates[i-1].getTime() === day_ms) {
                tempStreak++;
            } else {
                tempStreak = 1;
            }
            if (tempStreak > bestStreak) {
                bestStreak = tempStreak;
            }
        }
    }

    let currentStreak = 0;
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    
    const todayStr = toYYYYMMDD(today);
    const yesterdayStr = toYYYYMMDD(yesterday);
    
    const loggedDates = new Set(dates.map(d => toYYYYMMDD(d)));

    if (loggedDates.has(todayStr) || loggedDates.has(yesterdayStr)) {
        currentStreak = 1;
        let currentDate = loggedDates.has(todayStr) ? today : yesterday;
        let previousDay = new Date(currentDate);

        while (true) {
            previousDay.setDate(previousDay.getDate() - 1);
            const previousDayStr = toYYYYMMDD(previousDay);
            if (loggedDates.has(previousDayStr)) {
                currentStreak++;
            } else {
                break;
            }
        }
    }

    res.json({ currentStreak, bestStreak });
};

// @desc    Get data for analytics page (IMPROVED LOGIC)
const getAnalyticsData = async (req, res) => {
    const habits = await Habit.find({ user: req.user.id, archived: false });
    const habitIds = habits.map(h => h._id);

    // Get counts of 'done' and 'failed' logs specifically
    const doneLogs = await Log.countDocuments({ habit: { $in: habitIds }, status: 'done' });
    const failedLogs = await Log.countDocuments({ habit: { $in: habitIds }, status: 'failed' });

    const totalRatedLogs = doneLogs + failedLogs;
    
    // Calculate completion rate based on logs that are either done or failed
    const completionRate = totalRatedLogs > 0 ? (doneLogs / totalRatedLogs) * 100 : 0;

    res.json({
        completionRate: completionRate,
        totalHabits: habits.length,
        totalCompletions: doneLogs,
        totalFailures: failedLogs, // Send new stat to frontend
    });
};

// @desc    Subscribe user to push notifications
const subscribeToPush = async (req, res) => {
    const subscription = req.body;
    try {
        await User.findByIdAndUpdate(req.user.id, { pushSubscription: subscription });
        res.status(201).json({ message: 'Subscription saved.' });
    } catch (error) {
        console.error('Error saving subscription:', error);
        res.status(500).json({ message: 'Failed to save subscription.' });
    }
};

module.exports = {
  getHabits, addHabit, archiveHabit, logHabit, getHabitLogs, getHabitStreaks, getAnalyticsData, subscribeToPush
};