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
    name: 'Expense User',
    email: 'expense@example.com',
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(user);
  return { token: res.body.token, userId: res.body.user.id };
};

describe('Expense routes', () => {
  it('rejects unauthenticated access', async () => {
    const res = await request(app).get('/api/expenses');
    expect(res.status).toBe(401);
  });

  it('creates an expense scoped to the logged-in user (201)', async () => {
    const { token } = await registerAndLogin();

    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 42.5, description: 'Lunch' });

    expect(res.status).toBe(201);
    expect(res.body.data.amount).toBe(42.5);
    expect(res.body.data.description).toBe('Lunch');
  });

  it('rejects a negative amount with 400', async () => {
    const { token } = await registerAndLogin();

    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: -10, description: 'Bad' });

    expect(res.status).toBe(400);
  });

  it('lists expenses with pagination and filtering', async () => {
    const { token } = await registerAndLogin();

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 10, description: 'Coffee' });
    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 20, description: 'Groceries' });

    const res = await request(app)
      .get('/api/expenses?page=1&limit=10&search=Coffee')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
    expect(res.body).toHaveProperty('totalPages');
    expect(res.body).toHaveProperty('totalCount');
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].description).toBe('Coffee');
  });

  it('totalAmount sums EVERY matching expense, not just the current page', async () => {
    const { token } = await registerAndLogin();

    // 15 expenses of 10 each = 150 total, but the default page size is 10 -
    // totalAmount must reflect all 15, not just the 10 returned on page 1.
    for (let i = 0; i < 15; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await request(app)
        .post('/api/expenses')
        .set('Authorization', `Bearer ${token}`)
        .send({ amount: 10, description: `Item ${i}` });
    }

    const page1 = await request(app).get('/api/expenses?page=1&limit=10').set('Authorization', `Bearer ${token}`);
    expect(page1.body.data.length).toBe(10);
    expect(page1.body.totalCount).toBe(15);
    expect(page1.body.totalAmount).toBe(150);

    const page2 = await request(app).get('/api/expenses?page=2&limit=10').set('Authorization', `Bearer ${token}`);
    expect(page2.body.data.length).toBe(5);
    // totalAmount on page 2 should be identical to page 1 - it's a filter-wide total, not a per-page one.
    expect(page2.body.totalAmount).toBe(150);
  });

  it('totalAmount only sums expenses matching an active category filter', async () => {
    const { token } = await registerAndLogin({ email: 'catfilter@example.com' });

    const catRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Filtered Category' });
    const categoryId = catRes.body.data.id || catRes.body.data._id;

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 25, description: 'In category', category: categoryId });
    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 999, description: 'Uncategorized' });

    const res = await request(app)
      .get(`/api/expenses?category=${categoryId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.body.data.length).toBe(1);
    expect(res.body.totalAmount).toBe(25); // must NOT include the 999 uncategorized expense
  });

  it('updates own expense', async () => {
    const { token } = await registerAndLogin();

    const createRes = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 15, description: 'Snack' });

    const id = createRes.body.data._id;

    const updateRes = await request(app)
      .put(`/api/expenses/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 25 });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.amount).toBe(25);
  });

  it('deletes own expense', async () => {
    const { token } = await registerAndLogin();

    const createRes = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 15, description: 'ToDelete' });

    const id = createRes.body.data._id;

    const deleteRes = await request(app)
      .delete(`/api/expenses/${id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(deleteRes.status).toBe(200);

    const getRes = await request(app)
      .get(`/api/expenses/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(404);
  });

  it('rejects access to another user\'s expense', async () => {
    const { token: token1 } = await registerAndLogin({ email: 'user1@example.com' });
    const { token: token2 } = await registerAndLogin({ email: 'user2@example.com' });

    const createRes = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token1}`)
      .send({ amount: 15, description: 'Private' });

    const id = createRes.body.data._id;

    const res = await request(app)
      .get(`/api/expenses/${id}`)
      .set('Authorization', `Bearer ${token2}`);

    expect([403, 404]).toContain(res.status);
  });
});
