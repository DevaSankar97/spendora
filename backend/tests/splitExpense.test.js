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
    name: 'Split User',
    email: 'splituser@example.com',
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(user);
  return { token: res.body.token, userId: res.body.user.id };
};

describe('Split expense routes - CRUD', () => {
  it('rejects unauthenticated access', async () => {
    const res = await request(app).get('/api/split-expenses');
    expect(res.status).toBe(401);
  });

  it('creates an equal-split expense and computes shares evenly (with rounding absorbed by the last participant)', async () => {
    const { token } = await registerAndLogin();

    const res = await request(app)
      .post('/api/split-expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        description: 'Dinner',
        totalAmount: 100,
        splitType: 'equal',
        participants: [{ name: 'Alice' }, { name: 'Bob' }, { name: 'Carol' }],
      });

    expect(res.status).toBe(201);
    const shares = res.body.data.participants.map((p) => p.shareAmount);
    expect(shares.reduce((s, n) => s + n, 0)).toBeCloseTo(100, 2);
    // 100/3 = 33.33... - two should be 33.33 and the last absorbs the remainder.
    expect(shares[0]).toBeCloseTo(33.33, 2);
    expect(shares[1]).toBeCloseTo(33.33, 2);
    expect(res.body.data.totalPending).toBeCloseTo(100, 2);
    expect(res.body.data.status).toBe('open');
  });

  it('creates a custom-split expense and accepts shares that sum to the total', async () => {
    const { token } = await registerAndLogin();

    const res = await request(app)
      .post('/api/split-expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        description: 'Trip',
        totalAmount: 300,
        splitType: 'custom',
        participants: [
          { name: 'Alice', shareAmount: 100 },
          { name: 'Bob', shareAmount: 200 },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.participants[0].shareAmount).toBe(100);
    expect(res.body.data.participants[1].shareAmount).toBe(200);
  });

  it('rejects a custom split whose shares do not add up to the total amount', async () => {
    const { token } = await registerAndLogin();

    const res = await request(app)
      .post('/api/split-expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        description: 'Trip',
        totalAmount: 300,
        splitType: 'custom',
        participants: [
          { name: 'Alice', shareAmount: 100 },
          { name: 'Bob', shareAmount: 150 },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/add up/i);
  });

  it('records a payment against a participant and flips status to settled once everyone has fully paid', async () => {
    const { token } = await registerAndLogin();

    const createRes = await request(app)
      .post('/api/split-expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        description: 'Dinner',
        totalAmount: 100,
        splitType: 'custom',
        participants: [
          { name: 'Alice', shareAmount: 60 },
          { name: 'Bob', shareAmount: 40 },
        ],
      });
    const id = createRes.body.data.id || createRes.body.data._id;
    const [alice, bob] = createRes.body.data.participants;

    const pay1 = await request(app)
      .post(`/api/split-expenses/${id}/payments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ participantId: alice._id, amount: 60 });
    expect(pay1.status).toBe(201);
    expect(pay1.body.splitExpense.status).toBe('open'); // Bob still owes

    const pay2 = await request(app)
      .post(`/api/split-expenses/${id}/payments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ participantId: bob._id, amount: 40 });
    expect(pay2.status).toBe(201);
    expect(pay2.body.splitExpense.status).toBe('settled');
    expect(pay2.body.splitExpense.totalPending).toBe(0);
  });

  it('re-opens a settled split expense if a payment is deleted', async () => {
    const { token } = await registerAndLogin();

    const createRes = await request(app)
      .post('/api/split-expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Movie', totalAmount: 50, participants: [{ name: 'Alice' }] });
    const id = createRes.body.data.id || createRes.body.data._id;
    const [alice] = createRes.body.data.participants;

    const pay = await request(app)
      .post(`/api/split-expenses/${id}/payments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ participantId: alice._id, amount: 50 });
    expect(pay.body.splitExpense.status).toBe('settled');

    const del = await request(app)
      .delete(`/api/split-expenses/${id}/payments/${pay.body.data.id || pay.body.data._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);
    expect(del.body.splitExpense.status).toBe('open');
  });

  it('does not allow one user to access another user\'s split expense', async () => {
    const { token: tokenA } = await registerAndLogin({ email: 'usera@example.com' });
    const { token: tokenB } = await registerAndLogin({ email: 'userb@example.com' });

    const createRes = await request(app)
      .post('/api/split-expenses')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ description: 'Lunch', totalAmount: 40, participants: [{ name: 'Friend' }] });
    const id = createRes.body.data.id || createRes.body.data._id;

    const res = await request(app).get(`/api/split-expenses/${id}`).set('Authorization', `Bearer ${tokenB}`);
    expect(res.status).toBe(403);
  });

  it('summary aggregates totalOwedToYou across open expenses only', async () => {
    const { token } = await registerAndLogin();

    await request(app)
      .post('/api/split-expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Open one', totalAmount: 100, participants: [{ name: 'Alice' }] });

    const settledRes = await request(app)
      .post('/api/split-expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Settled one', totalAmount: 20, participants: [{ name: 'Bob' }] });
    const settledId = settledRes.body.data.id || settledRes.body.data._id;
    const [bob] = settledRes.body.data.participants;
    await request(app)
      .post(`/api/split-expenses/${settledId}/payments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ participantId: bob._id, amount: 20 });

    const summary = await request(app).get('/api/split-expenses/summary').set('Authorization', `Bearer ${token}`);
    expect(summary.status).toBe(200);
    expect(summary.body.data.openCount).toBe(1);
    expect(summary.body.data.settledCount).toBe(1);
    expect(summary.body.data.totalOwedToYou).toBe(100);
  });

  it('deletes a split expense and its payment history', async () => {
    const { token } = await registerAndLogin();

    const createRes = await request(app)
      .post('/api/split-expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'To delete', totalAmount: 30, participants: [{ name: 'Alice' }] });
    const id = createRes.body.data.id || createRes.body.data._id;

    const del = await request(app).delete(`/api/split-expenses/${id}`).set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);

    const getRes = await request(app).get(`/api/split-expenses/${id}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(404);
  });
});
