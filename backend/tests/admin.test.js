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
    email: 'regular@example.com',
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(user);
  return { token: res.body.token, userId: res.body.user.id };
};

const registerAdmin = async (overrides = {}) => {
  const { token, userId } = await registerUser({
    name: 'Admin User',
    email: 'admin@example.com',
    ...overrides,
  });
  await User.findByIdAndUpdate(userId, { role: 'admin' });
  // Re-login to get a token embedding the updated role (role isn't re-checked
  // from the token itself, but this keeps behavior consistent).
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: overrides.email || 'admin@example.com', password: 'password123' });
  return { token: loginRes.body.token, userId };
};

describe('Admin routes', () => {
  it('rejects a non-admin user with 403', async () => {
    const { token } = await registerUser();

    const res = await request(app).get('/api/admin/users').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it('rejects unauthenticated access with 401', async () => {
    const res = await request(app).get('/api/admin/users');
    expect(res.status).toBe(401);
  });

  it('allows an admin to list users', async () => {
    const { token } = await registerAdmin();
    await registerUser({ email: 'someone@example.com' });

    const res = await request(app).get('/api/admin/users').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(2);
  });

  it('allows an admin to deactivate a user', async () => {
    const { token } = await registerAdmin();
    const { userId } = await registerUser({ email: 'deactivateme@example.com' });

    const res = await request(app)
      .put(`/api/admin/users/${userId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isActive: false });

    expect(res.status).toBe(200);
    expect(res.body.data.isActive).toBe(false);
  });

  it('prevents an admin from deleting their own account', async () => {
    const { token, userId } = await registerAdmin();

    const res = await request(app)
      .delete(`/api/admin/users/${userId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
  });

  it('allows an admin to view platform stats', async () => {
    const { token } = await registerAdmin();

    const res = await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('totalUsers');
    expect(res.body).toHaveProperty('totalExpensesAmount');
    expect(res.body).toHaveProperty('expensesThisMonth');
    expect(res.body).toHaveProperty('topCategories');
    expect(res.body).toHaveProperty('newUsersThisWeek');
  });

  it('allows an admin to manage global categories', async () => {
    const { token } = await registerAdmin();

    const createRes = await request(app)
      .post('/api/admin/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Custom Global', icon: 'star', color: '#000000' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.isDefault).toBe(true);
    expect(createRes.body.data.createdBy).toBeNull();

    const listRes = await request(app)
      .get('/api/admin/categories')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBeGreaterThanOrEqual(1);

    const id = createRes.body.data._id;
    const updateRes = await request(app)
      .put(`/api/admin/categories/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Renamed Global' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.name).toBe('Renamed Global');

    const deleteRes = await request(app)
      .delete(`/api/admin/categories/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleteRes.status).toBe(200);
  });
});
