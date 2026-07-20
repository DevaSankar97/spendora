const request = require('supertest');
const { connect, closeDatabase, clearDatabase } = require('./setup');

let app;
let User;

beforeAll(async () => {
  await connect();
  // eslint-disable-next-line global-require
  app = require('../src/app');
  // eslint-disable-next-line global-require
  User = require('../src/models/User');
});

afterEach(async () => {
  await clearDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

const registerUser = async (overrides = {}) => {
  const user = {
    name: 'Regular User',
    email: 'stats-regular@example.com',
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(user);
  return { token: res.body.token, userId: res.body.user.id };
};

const registerAdmin = async (overrides = {}) => {
  const email = overrides.email || 'stats-admin@example.com';
  const { userId } = await registerUser({ name: 'Admin User', email, ...overrides });
  await User.findByIdAndUpdate(userId, { role: 'admin' });
  const loginRes = await request(app).post('/api/auth/login').send({ email, password: 'password123' });
  return { token: loginRes.body.token, userId };
};

describe('Admin stats', () => {
  it('GET /api/admin/stats returns the full shape the AdminOverview page expects', async () => {
    const { token } = await registerAdmin();
    const { token: userToken } = await registerUser();

    const catRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Travel' });

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ amount: 250, category: catRes.body.data._id, description: 'Flight' });

    const res = await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('totalUsers');
    // Distinct from totalExpensesAmount (a sum) - this is a plain document
    // count, which the AdminOverview page renders as "Total expenses logged".
    expect(typeof res.body.totalExpenses).toBe('number');
    expect(res.body.totalExpenses).toBeGreaterThanOrEqual(1);
    expect(res.body).toHaveProperty('totalExpensesAmount');
    expect(res.body).toHaveProperty('expensesThisMonth');
    expect(res.body.expensesThisMonth).toHaveProperty('count');
    expect(res.body.expensesThisMonth).toHaveProperty('total');
    expect(typeof res.body.momGrowthPct).toBe('number');
    expect(Array.isArray(res.body.topCategories)).toBe(true);
    if (res.body.topCategories.length > 0) {
      expect(res.body.topCategories[0]).toHaveProperty('category');
      // Must be `amount`, not `total` - CategoryDoughnut reads d.amount.
      expect(res.body.topCategories[0]).toHaveProperty('amount');
    }
    expect(res.body).toHaveProperty('newUsersThisWeek');
  });

  it('rejects a non-admin with 403', async () => {
    const { token } = await registerUser();
    const res = await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });
});
