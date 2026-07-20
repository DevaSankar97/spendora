const { generateDueRecurringExpenses } = require('../services/recurringService');

/**
 * Cron entry point: generates due expenses for ALL users (empty filter),
 * then logs a summary. Intended to be scheduled from server.js and never
 * imported by app.js/tests, so it has no effect on the Jest suite.
 */
const runRecurringJob = async () => {
  const startedAt = new Date();
  try {
    const { count } = await generateDueRecurringExpenses({});
    console.log(
      `[recurringJob] ${startedAt.toISOString()} - generated ${count} due expense(s) across all users`
    );
  } catch (err) {
    console.error(`[recurringJob] ${startedAt.toISOString()} - failed:`, err);
  }
};

module.exports = runRecurringJob;
