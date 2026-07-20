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

const currentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const registerAndLogin = async (overrides = {}) => {
  const user = {
    name: 'Budget User',
    email: 'budget@example.com',
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(user);
  return { token: res.body.token, userId: res.body.user.id };
};

const createCategory = async (token, name = 'Groceries') => {
  const res = await request(app)
    .post('/api/categories')
    .set('Authorization', `Bearer ${token}`)
    .send({ name });
  return res.body.data._id;
};

describe('Budget routes', () => {
  it('rejects creating a budget without monthlyLimit or month (400)', async () => {
    const { token } = await registerAndLogin();
    const categoryId = await createCategory(token);

    const res = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ category: categoryId });

    expect(res.status).toBe(400);
  });

  it('creates a budget with monthlyLimit + month (matches the frontend contract) and returns 201', async () => {
    const { token } = await registerAndLogin();
    const categoryId = await createCategory(token);

    const res = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ category: categoryId, monthlyLimit: 500, month: currentMonth() });

    expect(res.status).toBe(201);
    expect(res.body.data.monthlyLimit).toBe(500);
  });

  it('GET /api/budgets/status returns a display-ready category string and a `limit` alias', async () => {
    const { token } = await registerAndLogin();
    const categoryId = await createCategory(token, 'Dining');

    await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ category: categoryId, monthlyLimit: 200, month: currentMonth() });

    const res = await request(app)
      .get('/api/budgets/status')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    const entry = res.body.data[0];
    // `category` must be a plain display string, not the populated object -
    // the dashboard/budgets UI renders it directly as text.
    expect(typeof entry.category).toBe('string');
    expect(entry.category).toBe('Dining');
    expect(entry.limit).toBe(200);
    expect(entry.monthlyLimit).toBe(200);
    expect(entry).toHaveProperty('spent');
    expect(entry).toHaveProperty('isOverBudget');
  });

  it('correctly computes spent and flips isOverBudget once expenses exceed the limit', async () => {
    const { token } = await registerAndLogin();
    const categoryId = await createCategory(token, 'Fuel');

    await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ category: categoryId, monthlyLimit: 100, month: currentMonth() });

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 40, category: categoryId, description: 'Petrol' });

    let res = await request(app).get('/api/budgets/status').set('Authorization', `Bearer ${token}`);
    expect(res.body.data[0].spent).toBe(40);
    expect(res.body.data[0].isOverBudget).toBe(false);

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 80, category: categoryId, description: 'More petrol' });

    res = await request(app).get('/api/budgets/status').set('Authorization', `Bearer ${token}`);
    expect(res.body.data[0].spent).toBe(120);
    expect(res.body.data[0].isOverBudget).toBe(true);
  });

  it('an overall budget (no category) reports category as "Overall"', async () => {
    const { token } = await registerAndLogin();

    await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ monthlyLimit: 1000, month: currentMonth() });

    const res = await request(app).get('/api/budgets/status').set('Authorization', `Bearer ${token}`);
    expect(res.body.data[0].category).toBe('Overall');
  });

  it('deletes a budget', async () => {
    const { token } = await registerAndLogin();
    const categoryId = await createCategory(token);

    const createRes = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ category: categoryId, monthlyLimit: 50, month: currentMonth() });

    const deleteRes = await request(app)
      .delete(`/api/budgets/${createRes.body.data._id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(deleteRes.status).toBe(200);
  });
});
