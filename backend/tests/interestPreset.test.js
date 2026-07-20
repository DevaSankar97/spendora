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
    email: 'ipuser@example.com',
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(user);
  return { token: res.body.token, userId: res.body.user.id };
};

const registerAdmin = async (overrides = {}) => {
  const { userId } = await registerUser({
    name: 'Admin User',
    email: 'ipadmin@example.com',
    ...overrides,
  });
  await User.findByIdAndUpdate(userId, { role: 'admin' });
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: overrides.email || 'ipadmin@example.com', password: 'password123' });
  return { token: loginRes.body.token, userId };
};

describe('Interest preset routes (personal)', () => {
  it('rejects unauthenticated access', async () => {
    const res = await request(app).get('/api/interest-presets');
    expect(res.status).toBe(401);
  });

  it('creates, lists, updates, and deletes a personal preset', async () => {
    const { token } = await registerUser();

    const createRes = await request(app)
      .post('/api/interest-presets')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'My custom rate', interestType: 'percent_monthly', rate: 1.5 });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.name).toBe('My custom rate');
    expect(createRes.body.data.isDefault).toBe(false);

    const listRes = await request(app)
      .get('/api/interest-presets')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.some((p) => p.name === 'My custom rate')).toBe(true);

    const id = createRes.body.data._id;
    const updateRes = await request(app)
      .put(`/api/interest-presets/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ rate: 2 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.rate).toBe(2);

    const deleteRes = await request(app)
      .delete(`/api/interest-presets/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleteRes.status).toBe(200);
  });

  it('rejects an invalid interestType with 400', async () => {
    const { token } = await registerUser();

    const res = await request(app)
      .post('/api/interest-presets')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Bad preset', interestType: 'compound_yearly', rate: 5 });

    expect(res.status).toBe(400);
  });
});

describe('Admin interest preset routes', () => {
  it('rejects a normal user with 403', async () => {
    const { token } = await registerUser();

    const res = await request(app)
      .get('/api/admin/interest-presets')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it('allows an admin to manage global presets', async () => {
    const { token } = await registerAdmin();

    const createRes = await request(app)
      .post('/api/admin/interest-presets')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: '1% per month', interestType: 'percent_monthly', rate: 1 });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.isDefault).toBe(true);
    expect(createRes.body.data.createdBy).toBeNull();

    const listRes = await request(app)
      .get('/api/admin/interest-presets')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBeGreaterThanOrEqual(1);

    const id = createRes.body.data._id;
    const updateRes = await request(app)
      .put(`/api/admin/interest-presets/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: '1% monthly (standard)' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.name).toBe('1% monthly (standard)');

    const deleteRes = await request(app)
      .delete(`/api/admin/interest-presets/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleteRes.status).toBe(200);
  });

  it('editing/deleting a global preset never touches a loan that was created using its numbers', async () => {
    const { token } = await registerAdmin();

    const presetRes = await request(app)
      .post('/api/admin/interest-presets')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: '1% per month', interestType: 'percent_monthly', rate: 1 });
    const presetId = presetRes.body.data._id;

    // Simulate the frontend applying the preset's numbers onto a new loan -
    // the loan stores its own denormalized interestType/interestRate, not a
    // reference to the preset (see InterestPreset.js for why).
    const loanRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({
        borrowerName: 'Preset Borrower',
        principalAmount: 10000,
        interestType: presetRes.body.data.interestType,
        interestRate: presetRes.body.data.rate,
        dateGiven: new Date().toISOString(),
      });
    expect(loanRes.status).toBe(201);
    expect(loanRes.body.data.interestRate).toBe(1);

    // Now change the global preset drastically, and delete it entirely.
    await request(app)
      .put(`/api/admin/interest-presets/${presetId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ rate: 99 });
    await request(app)
      .delete(`/api/admin/interest-presets/${presetId}`)
      .set('Authorization', `Bearer ${token}`);

    const getLoanRes = await request(app)
      .get(`/api/loans/${loanRes.body.data._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(getLoanRes.status).toBe(200);
    expect(getLoanRes.body.data.interestRate).toBe(1);
  });
});
