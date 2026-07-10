const request = require('supertest');
const { connect, closeDatabase, clearDatabase } = require('./setup');

let app;
let User;
let Loan;
let Budget;
let Expense;
let sendDueReminders;

beforeAll(async () => {
  await connect();
  // eslint-disable-next-line global-require
  app = require('../src/app');
  // eslint-disable-next-line global-require
  User = require('../src/models/User');
  // eslint-disable-next-line global-require
  Loan = require('../src/models/Loan');
  // eslint-disable-next-line global-require
  Budget = require('../src/models/Budget');
  // eslint-disable-next-line global-require
  Expense = require('../src/models/Expense');
  // eslint-disable-next-line global-require
  ({ sendDueReminders } = require('../src/services/reminderService'));
});

afterEach(async () => {
  await clearDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

const registerAndLogin = async (overrides = {}) => {
  const user = {
    name: 'Reminder User',
    email: 'reminderuser@example.com',
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(user);
  return { token: res.body.token, userId: res.body.user.id };
};

// Tomorrow's date-of-month, matching computeNextInterestDueDate's own
// "roll to next month if today's date is already past the due day" logic
// closely enough to reliably land exactly one day from now.
const tomorrowDayOfMonth = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.getDate();
};

const currentMonthStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

describe('reminderService.sendDueReminders', () => {
  it('sends a loan reminder when interest is due tomorrow, and does not resend for the same due date', async () => {
    const { userId } = await registerAndLogin();
    const user = await User.findById(userId);

    await Loan.create({
      user: userId,
      borrowerName: 'Friend',
      principalAmount: 10000,
      interestType: 'percent_monthly',
      interestRate: 2,
      dateGiven: new Date(),
      interestDueDay: tomorrowDayOfMonth(),
    });

    const first = await sendDueReminders({ userId });
    expect(first.loanReminders).toBe(1);

    const loanAfter = await Loan.findOne({ user: userId });
    expect(loanAfter.lastReminderSentDate).not.toBeNull();

    // Running again immediately (same due date) should NOT send a second email.
    const second = await sendDueReminders({ userId });
    expect(second.loanReminders).toBe(0);
  });

  it('sends an installment-plan reminder when the next installment is due tomorrow', async () => {
    const { userId } = await registerAndLogin({ email: 'installmentreminder@example.com' });

    const dateGiven = new Date();
    dateGiven.setDate(dateGiven.getDate() - 6); // first weekly installment lands tomorrow

    await Loan.create({
      user: userId,
      borrowerName: 'Bank',
      direction: 'taken',
      principalAmount: 10000,
      repaymentPlan: 'installments',
      installmentAmount: 1250,
      installmentFrequency: 'weekly',
      installmentCount: 10,
      dateGiven,
    });

    const result = await sendDueReminders({ userId });
    expect(result.loanReminders).toBe(1);
  });

  it('does not send a reminder for a loan with no due date configured', async () => {
    const { userId } = await registerAndLogin({ email: 'nodue@example.com' });

    await Loan.create({
      user: userId,
      borrowerName: 'Friend',
      principalAmount: 5000,
      interestType: 'percent_monthly',
      interestRate: 2,
      dateGiven: new Date(),
      // no interestDueDay set
    });

    const result = await sendDueReminders({ userId });
    expect(result.loanReminders).toBe(0);
  });

  it('sends a budget alert once the threshold is crossed, and only once per month', async () => {
    const { userId } = await registerAndLogin({ email: 'budgetreminder@example.com' });

    const budget = await Budget.create({
      user: userId,
      category: null,
      monthlyLimit: 100,
      month: currentMonthStr(),
      alertThresholdPercent: 80,
    });

    await Expense.create({ user: userId, amount: 90, date: new Date() });

    const first = await sendDueReminders({ userId });
    expect(first.budgetAlerts).toBe(1);

    const budgetAfter = await Budget.findById(budget._id);
    expect(budgetAfter.lastAlertMonth).toBe(currentMonthStr());

    const second = await sendDueReminders({ userId });
    expect(second.budgetAlerts).toBe(0);
  });

  it('does not alert a budget under its threshold', async () => {
    const { userId } = await registerAndLogin({ email: 'underbudget@example.com' });

    await Budget.create({
      user: userId,
      category: null,
      monthlyLimit: 100,
      month: currentMonthStr(),
      alertThresholdPercent: 80,
    });
    await Expense.create({ user: userId, amount: 10, date: new Date() });

    const result = await sendDueReminders({ userId });
    expect(result.budgetAlerts).toBe(0);
  });

  it('scopes to a single user when userId is provided, ignoring other users\' due reminders', async () => {
    const { userId: userA } = await registerAndLogin({ email: 'usera-reminder@example.com' });
    const { userId: userB } = await registerAndLogin({ email: 'userb-reminder@example.com' });

    await Loan.create({
      user: userA,
      borrowerName: 'Friend A',
      principalAmount: 10000,
      interestType: 'percent_monthly',
      interestRate: 2,
      dateGiven: new Date(),
      interestDueDay: tomorrowDayOfMonth(),
    });
    await Loan.create({
      user: userB,
      borrowerName: 'Friend B',
      principalAmount: 10000,
      interestType: 'percent_monthly',
      interestRate: 2,
      dateGiven: new Date(),
      interestDueDay: tomorrowDayOfMonth(),
    });

    const scopedToA = await sendDueReminders({ userId: userA });
    expect(scopedToA.loanReminders).toBe(1);

    const loanB = await Loan.findOne({ user: userB });
    expect(loanB.lastReminderSentDate).toBeNull(); // untouched - B was not included
  });
});

describe('POST /api/reminders/send-now', () => {
  it('requires authentication', async () => {
    const res = await request(app).post('/api/reminders/send-now');
    expect(res.status).toBe(401);
  });

  it('triggers the reminder check for the current user only', async () => {
    const { token, userId } = await registerAndLogin({ email: 'manualtrigger@example.com' });

    await Loan.create({
      user: userId,
      borrowerName: 'Friend',
      principalAmount: 10000,
      interestType: 'percent_monthly',
      interestRate: 2,
      dateGiven: new Date(),
      interestDueDay: tomorrowDayOfMonth(),
    });

    const res = await request(app).post('/api/reminders/send-now').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.loanReminders).toBe(1);
  });
});
