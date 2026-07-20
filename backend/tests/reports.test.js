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
    name: 'Report User',
    email: 'report@example.com',
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(user);
  return { token: res.body.token, userId: res.body.user.id };
};

const createCategory = async (token, name = 'Food') => {
  const res = await request(app)
    .post('/api/categories')
    .set('Authorization', `Bearer ${token}`)
    .send({ name });
  return res.body.data._id;
};

describe('Report routes', () => {
  it('GET /api/reports/summary returns data.total and data.breakdown with category/amount fields', async () => {
    const { token } = await registerAndLogin();
    const categoryId = await createCategory(token);

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 30, category: categoryId, description: 'Dinner' });

    const now = new Date();
    const res = await request(app)
      .get(`/api/reports/summary?month=${now.getMonth() + 1}&year=${now.getFullYear()}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(30);
    expect(Array.isArray(res.body.data.breakdown)).toBe(true);
    expect(res.body.data.breakdown[0]).toHaveProperty('category', 'Food');
    expect(res.body.data.breakdown[0]).toHaveProperty('amount', 30);
  });

  it('GET /api/reports/dashboard returns the exact shape the Dashboard page expects', async () => {
    const { token } = await registerAndLogin();
    const categoryId = await createCategory(token, 'Rent');

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 1200, category: categoryId, description: 'Monthly rent' });

    const res = await request(app).get('/api/reports/dashboard').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    const { data } = res.body;
    expect(data.totalSpentThisMonth).toBe(1200);
    expect(data).toHaveProperty('budgetRemaining');
    expect(data.topCategory).toEqual({ name: 'Rent', amount: 1200 });
    expect(Array.isArray(data.recentTransactions)).toBe(true);
    expect(data.recentTransactions[0]).toHaveProperty('category', 'Rent');
    expect(Array.isArray(data.categoryBreakdown)).toBe(true);
    expect(data.monthlyTrend).toHaveProperty('labels');
    expect(data.monthlyTrend).toHaveProperty('values');
    expect(data.monthlyTrend.labels.length).toBe(6);
    expect(Array.isArray(data.budgets)).toBe(true);
  });

  it('GET /api/reports/dashboard returns null topCategory and zero total when there is no spending', async () => {
    const { token } = await registerAndLogin();

    const res = await request(app).get('/api/reports/dashboard').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.totalSpentThisMonth).toBe(0);
    expect(res.body.data.topCategory).toBeNull();
  });

  it('GET /api/reports/export/csv streams a CSV with a header row', async () => {
    const { token } = await registerAndLogin();
    const categoryId = await createCategory(token);

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 12, category: categoryId, description: 'Snacks' });

    const res = await request(app).get('/api/reports/export/csv').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.text.split('\n')[0]).toBe('date,category,description,amount,paymentMethod,tags');
    expect(res.text).toContain('Snacks');
  });

  it('GET /api/reports/export/csv?month=&year= filters to the requested month', async () => {
    const { token } = await registerAndLogin();
    const categoryId = await createCategory(token);

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 12, category: categoryId, description: 'ThisMonth' });

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 99, category: categoryId, description: 'OldExpense', date: '2020-01-15' });

    const now = new Date();
    const res = await request(app)
      .get(`/api/reports/export/csv?month=${now.getMonth() + 1}&year=${now.getFullYear()}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.text).toContain('ThisMonth');
    expect(res.text).not.toContain('OldExpense');
  });
});
