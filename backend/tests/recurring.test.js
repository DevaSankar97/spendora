const request = require('supertest');
const { connect, closeDatabase, clearDatabase } = require('./setup');

let app;

beforeAll(async () => {
  await connect();
  // eslint-disable-next-line global-require
  app = require('../src/app');
});

afterEach(async () => {
  await clearDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

const registerAndLogin = async (overrides = {}) => {
  const user = {
    name: 'Recurring User',
    email: 'recurring@example.com',
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(user);
  return { token: res.body.token, userId: res.body.user.id };
};

const createCategory = async (token, name = 'Subscriptions') => {
  const res = await request(app)
    .post('/api/categories')
    .set('Authorization', `Bearer ${token}`)
    .send({ name });
  return res.body.data._id;
};

describe('Recurring expense routes', () => {
  it('rejects a capitalized/invalid frequency with 400 (regression guard - the frontend used to send "Monthly")', async () => {
    const { token } = await registerAndLogin();
    const categoryId = await createCategory(token);

    const res = await request(app)
      .post('/api/recurring')
      .set('Authorization', `Bearer ${token}`)
      .send({
        amount: 15.99,
        category: categoryId,
        frequency: 'Monthly',
        startDate: new Date().toISOString(),
      });

    expect(res.status).toBe(400);
  });

  it('rejects a missing startDate with 400 (regression guard - the frontend used to send "nextDate" instead)', async () => {
    const { token } = await registerAndLogin();
    const categoryId = await createCategory(token);

    const res = await request(app)
      .post('/api/recurring')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 15.99, category: categoryId, frequency: 'monthly' });

    expect(res.status).toBe(400);
  });

  it('creates a recurring rule with the exact frontend contract (lowercase frequency + startDate)', async () => {
    const { token } = await registerAndLogin();
    const categoryId = await createCategory(token);

    const res = await request(app)
      .post('/api/recurring')
      .set('Authorization', `Bearer ${token}`)
      .send({
        amount: 15.99,
        category: categoryId,
        description: 'Netflix',
        frequency: 'monthly',
        startDate: new Date().toISOString(),
      });

    expect(res.status).toBe(201);
    expect(res.body.data.frequency).toBe('monthly');
  });

  it('generate-due creates an Expense from a past-due recurring rule and advances nextRunDate', async () => {
    const { token } = await registerAndLogin();
    const categoryId = await createCategory(token);

    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 3);

    const createRes = await request(app)
      .post('/api/recurring')
      .set('Authorization', `Bearer ${token}`)
      .send({
        amount: 9.99,
        category: categoryId,
        description: 'Overdue subscription',
        frequency: 'daily',
        startDate: pastDate.toISOString(),
      });

    const oldNextRunDate = createRes.body.data.nextRunDate;

    const genRes = await request(app)
      .post('/api/recurring/generate-due')
      .set('Authorization', `Bearer ${token}`);

    expect(genRes.status).toBe(200);
    expect(genRes.body.count).toBeGreaterThan(0);

    const expensesRes = await request(app)
      .get('/api/expenses')
      .set('Authorization', `Bearer ${token}`);
    expect(expensesRes.body.data.some((e) => e.description === 'Overdue subscription')).toBe(true);

    const listRes = await request(app).get('/api/recurring').set('Authorization', `Bearer ${token}`);
    const updated = listRes.body.data.find((r) => r._id === createRes.body.data._id);
    expect(new Date(updated.nextRunDate).getTime()).toBeGreaterThan(new Date(oldNextRunDate).getTime());
  });

  it('deletes a recurring rule', async () => {
    const { token } = await registerAndLogin();
    const categoryId = await createCategory(token);

    const createRes = await request(app)
      .post('/api/recurring')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 5, category: categoryId, frequency: 'weekly', startDate: new Date().toISOString() });

    const deleteRes = await request(app)
      .delete(`/api/recurring/${createRes.body.data._id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(deleteRes.status).toBe(200);
  });
});
