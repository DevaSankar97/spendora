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
  const user = { name: 'Filter User', email: 'filter-user@example.com', password: 'password123', ...overrides };
  const res = await request(app).post('/api/auth/register').send(user);
  return { token: res.body.token, userId: res.body.user.id };
};

const registerAdmin = async () => {
  const { userId } = await registerUser({ name: 'Admin', email: 'filter-admin@example.com' });
  await User.findByIdAndUpdate(userId, { role: 'admin' });
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'filter-admin@example.com', password: 'password123' });
  return { token: loginRes.body.token };
};

describe('Expense date-range filtering (dateFrom/dateTo contract)', () => {
  it('GET /api/expenses?dateFrom=&dateTo= only returns expenses in range', async () => {
    const { token } = await registerUser();

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 10, description: 'InRange', date: '2026-07-01' });
    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 20, description: 'OutOfRange', date: '2020-01-01' });

    const res = await request(app)
      .get('/api/expenses?dateFrom=2026-06-01&dateTo=2026-07-31')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].description).toBe('InRange');
  });
});

describe('Admin expense list - user search by name/email', () => {
  it('resolves a free-text user search to matching users instead of requiring a raw id', async () => {
    const { token: adminToken } = await registerAdmin();
    const { token: userToken } = await registerUser({ name: 'Jane Doe', email: 'jane@example.com' });
    await registerUser({ name: 'Someone Else', email: 'someone@example.com' });

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ amount: 33, description: 'Janes expense' });

    const res = await request(app)
      .get('/api/admin/expenses?user=jane')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].description).toBe('Janes expense');
  });

  it('returns an empty result (not an error) when no user matches the search', async () => {
    const { token: adminToken } = await registerAdmin();

    const res = await request(app)
      .get('/api/admin/expenses?user=nobody-matches-this')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(0);
  });
});
