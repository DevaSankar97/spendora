const RecurringExpense = require('../models/RecurringExpense');
const Expense = require('../models/Expense');

const advanceDate = (date, frequency) => {
  const next = new Date(date);
  switch (frequency) {
    case 'daily':
      next.setDate(next.getDate() + 1);
      break;
    case 'weekly':
      next.setDate(next.getDate() + 7);
      break;
    case 'monthly':
      next.setMonth(next.getMonth() + 1);
      break;
    case 'yearly':
      next.setFullYear(next.getFullYear() + 1);
      break;
    default:
      break;
  }
  return next;
};

/**
 * Finds all active recurring expenses whose nextRunDate is due (<= now),
 * matching the given base filter, creates the corresponding Expense docs,
 * and advances each recurring item's nextRunDate. Used by both the
 * HTTP route handler (scoped to a single user) and the scheduled cron job
 * (unscoped, across all users).
 *
 * @param {Object} filter - base Mongo filter, e.g. { user: userId } or {}
 * @returns {Promise<{ data: Array, count: number }>}
 */
const generateDueRecurringExpenses = async (filter = {}) => {
  const now = new Date();

  const dueItems = await RecurringExpense.find({
    ...filter,
    isActive: true,
    nextRunDate: { $lte: now },
  });

  const createdExpenses = [];

  for (const item of dueItems) {
    // eslint-disable-next-line no-await-in-loop
    const expense = await Expense.create({
      user: item.user,
      amount: item.amount,
      category: item.category || undefined,
      description: item.description,
      date: item.nextRunDate,
      paymentMethod: item.paymentMethod || undefined,
    });
    createdExpenses.push(expense);

    item.lastGeneratedDate = now;
    item.nextRunDate = advanceDate(item.nextRunDate, item.frequency);
    // eslint-disable-next-line no-await-in-loop
    await item.save();
  }

  return { data: createdExpenses, count: createdExpenses.length };
};

module.exports = { generateDueRecurringExpenses, advanceDate };
