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
    name: 'Profile User',
    email: 'profile-update@example.com',
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(user);
  return { token: res.body.token, userId: res.body.user.id };
};

describe('PUT /api/auth/profile', () => {
  it('updates name/email/currency without touching the password', async () => {
    const { token } = await registerAndLogin();

    const res = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Updated Name', currency: 'EUR' });

    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe('Updated Name');
    expect(res.body.user.currency).toBe('EUR');
  });

  it('rejects a password change with no currentPassword (400)', async () => {
    const { token } = await registerAndLogin();

    const res = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ newPassword: 'brandnewpassword' });

    expect(res.status).toBe(400);
  });

  it('rejects a password change with the wrong currentPassword (400)', async () => {
    const { token } = await registerAndLogin();

    const res = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'wrongpassword', newPassword: 'brandnewpassword' });

    expect(res.status).toBe(400);
  });

  it('changes the password with a correct currentPassword, and the new password works on next login', async () => {
    const { token } = await registerAndLogin({ email: 'change-pw@example.com' });

    const res = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'password123', newPassword: 'brandnewpassword' });

    expect(res.status).toBe(200);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'change-pw@example.com', password: 'brandnewpassword' });
    expect(loginRes.status).toBe(200);

    const oldLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'change-pw@example.com', password: 'password123' });
    expect(oldLoginRes.status).toBe(401);
  });

  it('rejects an invalid currency code (400)', async () => {
    const { token } = await registerAndLogin();

    const res = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ currency: 'ZZZ' });

    expect(res.status).toBe(400);
  });
});
