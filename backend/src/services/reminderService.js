const mongoose = require('mongoose');
const User = require('../models/User');
const Loan = require('../models/Loan');
const LoanPayment = require('../models/LoanPayment');
const Budget = require('../models/Budget');
const Expense = require('../models/Expense');
const sendEmail = require('../utils/sendEmail');
const { computeLoanStatus } = require('./loanService');

const currentMonthStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const monthRange = (monthStr) => {
  const [year, month] = monthStr.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 1, 0, 0, 0));
  return { start, end };
};

const dateKey = (d) => new Date(d).toISOString().slice(0, 10);

const daysBetween = (a, b) => {
  const dayA = new Date(a).setHours(0, 0, 0, 0);
  const dayB = new Date(b).setHours(0, 0, 0, 0);
  return Math.round((dayA - dayB) / 86400000);
};

/**
 * Sends a "due tomorrow" reminder email for a loan when its next due date
 * (interest-only's nextInterestDueDate, or an installment plan's
 * nextInstallmentDueDate) is exactly one day away. `lastReminderSentDate`
 * tracks which due date the last reminder was about, so the SAME due date
 * never emails twice, but the following one (next week/month) still will.
 * Returns true if an email was sent.
 */
const checkAndSendLoanReminder = async (loan, user, now) => {
  const payments = await LoanPayment.find({ loan: loan._id });
  const status = computeLoanStatus(loan, payments);
  const dueDate = loan.repaymentPlan === 'installments' ? status.nextInstallmentDueDate : status.nextInterestDueDate;
  if (!dueDate) return false;
  if (daysBetween(dueDate, now) !== 1) return false;

  const dueKey = dateKey(dueDate);
  if (loan.lastReminderSentDate && dateKey(loan.lastReminderSentDate) === dueKey) return false;

  const isTaken = loan.direction === 'taken';
  const whoWhat = isTaken ? `a payment to ${loan.borrowerName}` : `a payment from ${loan.borrowerName}`;
  const amount = loan.repaymentPlan === 'installments' ? loan.installmentAmount : status.pendingInterest;

  await sendEmail({
    to: user.email,
    subject: `Reminder: ${whoWhat} is due tomorrow`,
    text: `${whoWhat} of approximately ${amount} is due tomorrow (${dueKey}).`,
    html: `<p>${whoWhat} of approximately <strong>${amount}</strong> is due tomorrow (${dueKey}).</p>`,
  });

  loan.lastReminderSentDate = dueDate;
  await loan.save();
  return true;
};

/**
 * Sends a one-time-per-month alert once a budget's spend crosses its
 * alertThresholdPercent. `lastAlertMonth` stops it from re-sending every
 * day for the rest of that month once it's already crossed. Only checks
 * budgets for the CURRENT month - past months' budgets are done, and
 * future months have no spend yet.
 */
const checkAndSendBudgetAlert = async (budget, user) => {
  const month = budget.month;
  if (month !== currentMonthStr()) return false;
  if (budget.lastAlertMonth === month) return false;

  const { start, end } = monthRange(month);
  const userObjectId = new mongoose.Types.ObjectId(budget.user);
  const filter = { user: userObjectId, date: { $gte: start, $lt: end } };
  if (budget.category) filter.category = new mongoose.Types.ObjectId(budget.category);

  const agg = await Expense.aggregate([{ $match: filter }, { $group: { _id: null, total: { $sum: '$amount' } } }]);
  const spent = agg.length > 0 ? agg[0].total : 0;
  const percentUsed = budget.monthlyLimit > 0 ? (spent / budget.monthlyLimit) * 100 : 0;
  if (percentUsed < budget.alertThresholdPercent) return false;

  await sendEmail({
    to: user.email,
    subject: `Budget alert: ${Math.round(percentUsed)}% used this month`,
    text: `You've spent ${spent} of your ${budget.monthlyLimit} budget for ${month} (${Math.round(percentUsed)}%).`,
    html: `<p>You've spent <strong>${spent}</strong> of your <strong>${budget.monthlyLimit}</strong> budget for ${month} (<strong>${Math.round(percentUsed)}%</strong>).</p>`,
  });

  budget.lastAlertMonth = month;
  await budget.save();
  return true;
};

/**
 * Runs both the loan due-date check and the budget threshold check across
 * users. Pass { userId } to scope to a single user (used by the manual
 * "send reminders now" endpoint so a user can test/trigger it on demand);
 * omit it to run for everyone (used by the daily cron job).
 */
const sendDueReminders = async ({ userId } = {}) => {
  const now = new Date();
  const userFilter = userId ? { _id: userId } : {};
  const users = await User.find(userFilter);

  let loanReminders = 0;
  let budgetAlerts = 0;

  for (const user of users) {
    // eslint-disable-next-line no-await-in-loop
    const loans = await Loan.find({ user: user._id, status: 'active' });
    for (const loan of loans) {
      // eslint-disable-next-line no-await-in-loop
      const sent = await checkAndSendLoanReminder(loan, user, now);
      if (sent) loanReminders += 1;
    }

    // eslint-disable-next-line no-await-in-loop
    const budgets = await Budget.find({ user: user._id, month: currentMonthStr() });
    for (const budget of budgets) {
      // eslint-disable-next-line no-await-in-loop
      const sent = await checkAndSendBudgetAlert(budget, user);
      if (sent) budgetAlerts += 1;
    }
  }

  return { loanReminders, budgetAlerts };
};

module.exports = { sendDueReminders, checkAndSendLoanReminder, checkAndSendBudgetAlert };
