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

const validUser = {
  name: 'Verify Me',
  email: 'verifyme@example.com',
  password: 'password123',
};

const registerAndLogin = async (overrides = {}) => {
  const user = { ...validUser, ...overrides };
  const res = await request(app).post('/api/auth/register').send(user);
  return res;
};

describe('Email verification', () => {
  it('register triggers the verification flow and returns a dev token in non-production', async () => {
    const res = await registerAndLogin();

    expect(res.status).toBe(201);
    expect(res.body.user.isEmailVerified).toBe(false);
    expect(res.body).toHaveProperty('devVerificationToken');
    expect(typeof res.body.devVerificationToken).toBe('string');
    expect(res.body.devVerificationToken.length).toBeGreaterThan(0);
  });

  it('verifies email with a valid token and sets isEmailVerified true', async () => {
    const registerRes = await registerAndLogin();
    const { devVerificationToken, token } = registerRes.body;

    const verifyRes = await request(app).get(`/api/auth/verify-email/${devVerificationToken}`);
    expect(verifyRes.status).toBe(200);

    const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.isEmailVerified).toBe(true);
  });

  it('rejects verification with an invalid/garbage token', async () => {
    await registerAndLogin();

    const res = await request(app).get('/api/auth/verify-email/not-a-real-token');
    expect(res.status).toBe(400);
  });

  it('rejects verification with an expired token', async () => {
    const registerRes = await registerAndLogin();
    const { devVerificationToken } = registerRes.body;

    // Force the stored expiry into the past directly via the model.
    await User.findOneAndUpdate(
      { email: validUser.email },
      { emailVerificationExpires: new Date(Date.now() - 1000) }
    );

    const res = await request(app).get(`/api/auth/verify-email/${devVerificationToken}`);
    expect(res.status).toBe(400);
  });

  it('resend-verification works when unverified and returns a dev token', async () => {
    const registerRes = await registerAndLogin();
    const { token } = registerRes.body;

    const res = await request(app)
      .post('/api/auth/resend-verification')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('devVerificationToken');
  });

  it('resend-verification is a graceful no-op when already verified', async () => {
    const registerRes = await registerAndLogin();
    const { devVerificationToken, token } = registerRes.body;

    await request(app).get(`/api/auth/verify-email/${devVerificationToken}`);

    const res = await request(app)
      .post('/api/auth/resend-verification')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Email is already verified');
    expect(res.body).not.toHaveProperty('devVerificationToken');
  });
});

describe('Password reset', () => {
  it('returns the identical generic response for an existing and a non-existing email', async () => {
    await registerAndLogin();

    const resExisting = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: validUser.email });
    const resMissing = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'doesnotexist@example.com' });

    expect(resExisting.status).toBe(200);
    expect(resMissing.status).toBe(200);
    expect(resExisting.body.message).toBe(resMissing.body.message);
  });

  it('successfully changes the password via reset token, verified by logging in with the new password', async () => {
    await registerAndLogin();

    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: validUser.email });
    const { devResetToken } = forgotRes.body;
    expect(devResetToken).toBeTruthy();

    const newPassword = 'brandNewPassword456';
    const resetRes = await request(app)
      .post(`/api/auth/reset-password/${devResetToken}`)
      .send({ password: newPassword });
    expect(resetRes.status).toBe(200);

    const loginNew = await request(app)
      .post('/api/auth/login')
      .send({ email: validUser.email, password: newPassword });
    expect(loginNew.status).toBe(200);
    expect(loginNew.body).toHaveProperty('token');

    const loginOld = await request(app)
      .post('/api/auth/login')
      .send({ email: validUser.email, password: validUser.password });
    expect(loginOld.status).toBe(401);
  });

  it('rejects reset-password with an invalid token', async () => {
    const res = await request(app)
      .post('/api/auth/reset-password/not-a-real-token')
      .send({ password: 'somenewpassword' });

    expect(res.status).toBe(400);
  });

  it('rejects reset-password with an expired token', async () => {
    await registerAndLogin();

    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: validUser.email });
    const { devResetToken } = forgotRes.body;

    await User.findOneAndUpdate(
      { email: validUser.email },
      { passwordResetExpires: new Date(Date.now() - 1000) }
    );

    const res = await request(app)
      .post(`/api/auth/reset-password/${devResetToken}`)
      .send({ password: 'somenewpassword' });

    expect(res.status).toBe(400);
  });
});
