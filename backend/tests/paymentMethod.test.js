const request = require('supertest');
const mongoose = require('mongoose');
const { connect, closeDatabase, clearDatabase } = require('./setup');

let app;
let User;
let PaymentMethod;
let Expense;
let seedPaymentMethods;
let migratePaymentMethods;

beforeAll(async () => {
  await connect();
  // eslint-disable-next-line global-require
  app = require('../src/app');
  // eslint-disable-next-line global-require
  User = require('../src/models/User');
  // eslint-disable-next-line global-require
  PaymentMethod = require('../src/models/PaymentMethod');
  // eslint-disable-next-line global-require
  Expense = require('../src/models/Expense');
  // eslint-disable-next-line global-require
  seedPaymentMethods = require('../src/config/seedPaymentMethods');
  // eslint-disable-next-line global-require
  migratePaymentMethods = require('../src/config/migratePaymentMethods');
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
    email: 'pmuser@example.com',
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(user);
  return { token: res.body.token, userId: res.body.user.id };
};

const registerAdmin = async (overrides = {}) => {
  const { userId } = await registerUser({
    name: 'Admin User',
    email: 'pmadmin@example.com',
    ...overrides,
  });
  await User.findByIdAndUpdate(userId, { role: 'admin' });
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: overrides.email || 'pmadmin@example.com', password: 'password123' });
  return { token: loginRes.body.token, userId };
};

describe('Payment method routes (personal)', () => {
  it('creates, lists, updates, and deletes a personal payment method', async () => {
    const { token } = await registerUser();

    const createRes = await request(app)
      .post('/api/payment-methods')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Crypto Wallet', icon: 'coin', color: '#111111' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.name).toBe('Crypto Wallet');
    expect(createRes.body.data.isDefault).toBe(false);

    const listRes = await request(app)
      .get('/api/payment-methods')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.some((pm) => pm.name === 'Crypto Wallet')).toBe(true);

    const id = createRes.body.data._id;
    const updateRes = await request(app)
      .put(`/api/payment-methods/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Renamed Wallet' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.name).toBe('Renamed Wallet');

    const deleteRes = await request(app)
      .delete(`/api/payment-methods/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleteRes.status).toBe(200);
  });

  it('rejects unauthenticated access', async () => {
    const res = await request(app).get('/api/payment-methods');
    expect(res.status).toBe(401);
  });
});

describe('Admin payment method routes', () => {
  it('rejects a normal user with 403', async () => {
    const { token } = await registerUser();

    const res = await request(app)
      .get('/api/admin/payment-methods')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it('allows an admin to manage global payment methods', async () => {
    const { token } = await registerAdmin();

    const createRes = await request(app)
      .post('/api/admin/payment-methods')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Custom Global Method', icon: 'star', color: '#000000' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.isDefault).toBe(true);
    expect(createRes.body.data.createdBy).toBeNull();

    const listRes = await request(app)
      .get('/api/admin/payment-methods')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBeGreaterThanOrEqual(1);

    const id = createRes.body.data._id;
    const updateRes = await request(app)
      .put(`/api/admin/payment-methods/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Renamed Global Method' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.name).toBe('Renamed Global Method');

    const deleteRes = await request(app)
      .delete(`/api/admin/payment-methods/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleteRes.status).toBe(200);
  });
});

describe('Expense creation with paymentMethod id', () => {
  it('accepts a valid payment method id (201)', async () => {
    const { token } = await registerUser();
    const pm = await PaymentMethod.create({ name: 'Cash Test', isDefault: false, createdBy: null });

    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 12, description: 'Snack', paymentMethod: pm._id.toString() });

    expect(res.status).toBe(201);
    expect(res.body.data.paymentMethod).toBe(pm._id.toString());
  });

  it('rejects an invalid payment method id (400)', async () => {
    const { token } = await registerUser();

    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 12, description: 'Snack', paymentMethod: 'not-a-valid-id' });

    expect(res.status).toBe(400);
  });
});

describe('Currency validation on profile update', () => {
  it('accepts a valid currency code', async () => {
    const { token } = await registerUser();

    const res = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ currency: 'USD' });

    expect(res.status).toBe(200);
    expect(res.body.user.currency).toBe('USD');
  });

  it('rejects an invalid currency code with 400', async () => {
    const { token } = await registerUser();

    const res = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ currency: 'XXX' });

    expect(res.status).toBe(400);
  });
});

describe('Legacy paymentMethod migration', () => {
  it('migrates a raw legacy string paymentMethod to the matching seeded PaymentMethod ObjectId', async () => {
    await seedPaymentMethods();

    const { token, userId } = await registerUser();

    // Bypass Mongoose casting entirely by inserting via the raw driver collection,
    // simulating a pre-migration document with the old string enum value.
    const insertResult = await Expense.collection.insertOne({
      user: new mongoose.Types.ObjectId(userId),
      amount: 50,
      description: 'Legacy expense',
      date: new Date(),
      paymentMethod: 'card',
      tags: [],
      receiptUrl: '',
      createdAt: new Date(),
    });

    const { expenseMigrated } = await migratePaymentMethods();
    expect(expenseMigrated).toBeGreaterThanOrEqual(1);

    const migratedDoc = await Expense.collection.findOne({ _id: insertResult.insertedId });
    expect(migratedDoc.paymentMethod).toBeTruthy();
    expect(typeof migratedDoc.paymentMethod).not.toBe('string');

    const matchingPaymentMethod = await PaymentMethod.findOne({ name: 'Credit Card', createdBy: null });
    expect(matchingPaymentMethod).toBeTruthy();
    expect(migratedDoc.paymentMethod.toString()).toBe(matchingPaymentMethod._id.toString());

    // Confirm the API can now read it back cleanly through the ObjectId schema/populate.
    const getRes = await request(app)
      .get(`/api/expenses/${insertResult.insertedId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.paymentMethod.name).toBe('Credit Card');
  });

  it('is idempotent - running it again with no legacy strings left is a no-op', async () => {
    await seedPaymentMethods();
    const result = await migratePaymentMethods();
    expect(result.expenseMigrated).toBe(0);
    expect(result.recurringMigrated).toBe(0);
  });
});
