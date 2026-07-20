const request = require('supertest');
const { connect, closeDatabase, clearDatabase } = require('./setup');

let app;
let User;

beforeAll(async () => {
  await connect();
  // Require app AFTER env vars are set and DB is connected.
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

const validUser = {
  name: 'Jane Doe',
  email: 'jane@example.com',
  password: 'password123',
};

describe('Auth routes', () => {
  describe('POST /api/auth/register', () => {
    it('registers a new user and returns 201 with user + token', async () => {
      const res = await request(app).post('/api/auth/register').send(validUser);

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('token');
      expect(res.body.user).toMatchObject({
        name: validUser.name,
        email: validUser.email,
        role: 'user',
      });
      expect(res.body.user).not.toHaveProperty('password');
    });

    it('rejects duplicate email registration', async () => {
      await request(app).post('/api/auth/register').send(validUser);
      const res = await request(app).post('/api/auth/register').send(validUser);

      expect(res.status).toBe(400);
    });

    it('rejects registration with missing email', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'No Email', password: 'password123' });

      expect(res.status).toBe(400);
    });

    it('rejects registration with a too-short password', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Short Pw', email: 'short@example.com', password: '123' });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send(validUser);
    });

    it('logs in with correct credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: validUser.email, password: validUser.password });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('token');
      expect(res.body.user.email).toBe(validUser.email);
    });

    it('rejects login with wrong password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: validUser.email, password: 'wrongpassword' });

      expect(res.status).toBe(401);
    });

    it('rejects login for inactive user', async () => {
      await User.findOneAndUpdate({ email: validUser.email }, { isActive: false });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: validUser.email, password: validUser.password });

      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/auth/me', () => {
    it('requires authentication', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });

    it('returns the current user profile with a valid token', async () => {
      const registerRes = await request(app).post('/api/auth/register').send(validUser);
      const { token } = registerRes.body;

      const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe(validUser.email);
    });
  });
});
