require('dotenv').config();

const cron = require('node-cron');
const app = require('./app');
const connectDB = require('./config/db');
const seedDefaultCategories = require('./config/seedCategories');
const seedPaymentMethods = require('./config/seedPaymentMethods');
const seedInterestPresets = require('./config/seedInterestPresets');
const migratePaymentMethods = require('./config/migratePaymentMethods');
const backfillUserCurrency = require('./config/backfillUserCurrency');
const runRecurringJob = require('./jobs/recurringJob');
const runReminderJob = require('./jobs/reminderJob');

const PORT = process.env.PORT || 5000;

const start = async () => {
  await connectDB();
  await seedDefaultCategories();
  await seedPaymentMethods();
  await seedInterestPresets();
  await migratePaymentMethods();
  await backfillUserCurrency();

  // Schedule the recurring-expense generator to run daily at 1am. Never
  // scheduled in the test env - Jest requires src/app.js directly and never
  // runs this file, but we still guard explicitly for safety/clarity.
  if (process.env.NODE_ENV !== 'test') {
    cron.schedule('0 1 * * *', () => {
      runRecurringJob();
    });
    // Daily at 8am - a more sensible "check your email" moment than 1am
    // for due-date/budget reminders (unlike the recurring-expense
    // generator above, which just needs to run sometime overnight).
    cron.schedule('0 8 * * *', () => {
      runReminderJob();
    });
  }

  app.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
};

start();
