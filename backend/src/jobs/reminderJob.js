const { sendDueReminders } = require('../services/reminderService');

/**
 * Cron entry point: checks due-date loan reminders and budget threshold
 * alerts for ALL users, then logs a summary. Intended to be scheduled from
 * server.js only, never imported by app.js/tests, so it has no effect on
 * the Jest suite.
 */
const runReminderJob = async () => {
  const startedAt = new Date();
  try {
    const { loanReminders, budgetAlerts } = await sendDueReminders({});
    console.log(
      `[reminderJob] ${startedAt.toISOString()} - sent ${loanReminders} loan reminder(s) and ${budgetAlerts} budget alert(s)`
    );
  } catch (err) {
    console.error(`[reminderJob] ${startedAt.toISOString()} - failed:`, err);
  }
};

module.exports = runReminderJob;
