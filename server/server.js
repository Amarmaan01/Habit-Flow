const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const cron = require('node-cron');
const webpush = require('web-push');
const connectDB = require('./config/db');
const User = require('./models/User');
const Habit = require('./models/Habit');

dotenv.config();
connectDB();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Setup VAPID keys for web-push
webpush.setVapidDetails(
  'mailto:your_email@example.com',
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/habits', require('./routes/habitRoutes'));

// Cron job to send morning reminders at 8 AM daily
cron.schedule('0 8 * * *', async () => {
    console.log('Running morning reminder cron job...');
    const habits = await Habit.find({ time: 'Morning', archived: false }).populate('user');
    habits.forEach(habit => {
        if (habit.user && habit.user.pushSubscription) {
            const payload = JSON.stringify({ title: 'Morning Habit Reminder', body: `Don't forget to complete: ${habit.name}` });
            webpush.sendNotification(habit.user.pushSubscription, payload).catch(error => console.error(error));
        }
    });
});


const PORT = process.env.PORT || 5001;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));