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
    name: 'Lender User',
    email: 'lender@example.com',
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(user);
  return { token: res.body.token, userId: res.body.user.id };
};

// N full months ago, same day-of-month (used to make interest-accrual math
// deterministic in tests regardless of when they run).
const monthsAgo = (n) => {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return d.toISOString();
};

// N full weeks ago, same day-of-week (used to make the installment schedule
// deterministic regardless of when the tests run).
const weeksAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n * 7);
  return d.toISOString();
};

// N days ago - gives finer-grained control than weeksAgo for building
// installment-plan due-date fixtures with a safe margin around boundaries.
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
};

describe('Loan routes - CRUD', () => {
  it('rejects unauthenticated access', async () => {
    const res = await request(app).get('/api/loans');
    expect(res.status).toBe(401);
  });

  it('rejects creating a loan without borrowerName/principalAmount/dateGiven (400)', async () => {
    const { token } = await registerAndLogin();
    const res = await request(app).post('/api/loans').set('Authorization', `Bearer ${token}`).send({});
    expect(res.status).toBe(400);
  });

  it('creates a loan with sensible defaults (percent_monthly interest) and returns computed fields', async () => {
    const { token } = await registerAndLogin();

    const res = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({
        borrowerName: 'Ramesh',
        principalAmount: 10000,
        interestType: 'percent_monthly',
        interestRate: 2,
        dateGiven: monthsAgo(0),
      });

    expect(res.status).toBe(201);
    expect(res.body.data.borrowerName).toBe('Ramesh');
    expect(res.body.data.status).toBe('active');
    expect(res.body.data).toHaveProperty('pendingPrincipal', 10000);
    expect(res.body.data).toHaveProperty('pendingInterest');
    expect(res.body.data).toHaveProperty('totalPending');
    expect(res.body.data).toHaveProperty('monthsElapsed');
  });

  it('lists only the current user\'s loans', async () => {
    const { token: token1 } = await registerAndLogin({ email: 'lender1@example.com' });
    const { token: token2 } = await registerAndLogin({ email: 'lender2@example.com' });

    await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token1}`)
      .send({ borrowerName: 'Private Borrower', principalAmount: 500, dateGiven: monthsAgo(0) });

    const res = await request(app).get('/api/loans').set('Authorization', `Bearer ${token2}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(0);
  });

  it('rejects a non-owner from viewing/editing/deleting another user\'s loan (403)', async () => {
    const { token: token1 } = await registerAndLogin({ email: 'owner@example.com' });
    const { token: token2 } = await registerAndLogin({ email: 'intruder@example.com' });

    const createRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token1}`)
      .send({ borrowerName: 'Secret Borrower', principalAmount: 500, dateGiven: monthsAgo(0) });
    const id = createRes.body.data._id;

    const getRes = await request(app).get(`/api/loans/${id}`).set('Authorization', `Bearer ${token2}`);
    expect(getRes.status).toBe(403);

    const putRes = await request(app)
      .put(`/api/loans/${id}`)
      .set('Authorization', `Bearer ${token2}`)
      .send({ notes: 'hacked' });
    expect(putRes.status).toBe(403);

    const delRes = await request(app).delete(`/api/loans/${id}`).set('Authorization', `Bearer ${token2}`);
    expect(delRes.status).toBe(403);
  });

  it('updates a loan (e.g. closing it)', async () => {
    const { token } = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ borrowerName: 'Suresh', principalAmount: 1000, dateGiven: monthsAgo(0) });

    const res = await request(app)
      .put(`/api/loans/${createRes.body.data._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'closed' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('closed');
  });

  it('deletes a loan and cascades its payments', async () => {
    const { token } = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ borrowerName: 'ToDelete', principalAmount: 1000, dateGiven: monthsAgo(0) });
    const id = createRes.body.data._id;

    await request(app)
      .post(`/api/loans/${id}/payments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 100, type: 'principal' });

    const delRes = await request(app).delete(`/api/loans/${id}`).set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);

    const getRes = await request(app).get(`/api/loans/${id}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(404);
  });
});

describe('Loan routes - interest accrual math', () => {
  it('percent_monthly: 3 months at 2%/month on 10000 principal accrues 600 interest', async () => {
    const { token } = await registerAndLogin();

    const createRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({
        borrowerName: 'Percent Test',
        principalAmount: 10000,
        interestType: 'percent_monthly',
        interestRate: 2,
        dateGiven: monthsAgo(3),
      });

    expect(createRes.body.data.monthsElapsed).toBe(3);
    expect(createRes.body.data.interestAccrued).toBe(600);
    expect(createRes.body.data.pendingInterest).toBe(600);
  });

  it('fixed_monthly: 4 months at a flat 300/month accrues 1200 interest', async () => {
    const { token } = await registerAndLogin();

    const createRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({
        borrowerName: 'Fixed Test',
        principalAmount: 5000,
        interestType: 'fixed_monthly',
        interestRate: 300,
        dateGiven: monthsAgo(4),
      });

    expect(createRes.body.data.interestAccrued).toBe(1200);
  });

  it('interestType none accrues zero interest regardless of time elapsed', async () => {
    const { token } = await registerAndLogin();

    const createRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({
        borrowerName: 'Interest Free',
        principalAmount: 2000,
        interestType: 'none',
        dateGiven: monthsAgo(6),
      });

    expect(createRes.body.data.interestAccrued).toBe(0);
    expect(createRes.body.data.pendingInterest).toBe(0);
  });
});

describe('Loan payments', () => {
  it('recording an interest payment reduces pendingInterest but not pendingPrincipal', async () => {
    const { token } = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({
        borrowerName: 'Payer',
        principalAmount: 10000,
        interestType: 'percent_monthly',
        interestRate: 2,
        dateGiven: monthsAgo(2),
      });
    const id = createRes.body.data._id;
    expect(createRes.body.data.interestAccrued).toBe(400);

    const payRes = await request(app)
      .post(`/api/loans/${id}/payments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 400, type: 'interest' });

    expect(payRes.status).toBe(201);
    expect(payRes.body.loan.pendingInterest).toBe(0);
    expect(payRes.body.loan.pendingPrincipal).toBe(10000);
  });

  it('recording a principal payment reduces pendingPrincipal', async () => {
    const { token } = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ borrowerName: 'PrincipalPayer', principalAmount: 10000, dateGiven: monthsAgo(0) });
    const id = createRes.body.data._id;

    const payRes = await request(app)
      .post(`/api/loans/${id}/payments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 4000, type: 'principal' });

    expect(payRes.body.loan.pendingPrincipal).toBe(6000);
  });

  it('handles interest-only payments for several months followed by a single lump-sum principal payoff (common informal-lending pattern)', async () => {
    const { token } = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({
        borrowerName: 'InterestOnlyThenPayoff',
        principalAmount: 10000,
        interestType: 'percent_monthly',
        interestRate: 1,
        dateGiven: monthsAgo(3),
      });
    const id = createRes.body.data._id;
    // 3 months at 1%/month on 10000 = 300 total accrued interest.
    expect(createRes.body.data.interestAccrued).toBe(300);

    // Borrower pays interest-only for 3 straight months (100 each) - none of
    // these should touch pendingPrincipal at all.
    for (let i = 0; i < 3; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const payRes = await request(app)
        .post(`/api/loans/${id}/payments`)
        .set('Authorization', `Bearer ${token}`)
        .send({ amount: 100, type: 'interest' });
      expect(payRes.body.loan.pendingPrincipal).toBe(10000);
    }

    const afterInterestOnly = await request(app).get(`/api/loans/${id}`).set('Authorization', `Bearer ${token}`);
    expect(afterInterestOnly.body.data.pendingInterest).toBe(0);
    expect(afterInterestOnly.body.data.pendingPrincipal).toBe(10000);
    expect(afterInterestOnly.body.data.totalInterestPaid).toBe(300);

    // Now the borrower returns the entire principal in one lump sum.
    const payoffRes = await request(app)
      .post(`/api/loans/${id}/payments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 10000, type: 'principal' });

    expect(payoffRes.body.loan.pendingPrincipal).toBe(0);
    expect(payoffRes.body.loan.totalPrincipalPaid).toBe(10000);
    expect(payoffRes.body.loan.totalPending).toBe(0);
  });

  it('rejects a zero/negative payment amount (400)', async () => {
    const { token } = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ borrowerName: 'BadPay', principalAmount: 1000, dateGiven: monthsAgo(0) });

    const res = await request(app)
      .post(`/api/loans/${createRes.body.data._id}/payments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 0, type: 'principal' });

    expect(res.status).toBe(400);
  });

  it('lists and deletes payments, recomputing the loan status afterward', async () => {
    const { token } = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ borrowerName: 'DeletePay', principalAmount: 1000, dateGiven: monthsAgo(0) });
    const id = createRes.body.data._id;

    const payRes = await request(app)
      .post(`/api/loans/${id}/payments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 200, type: 'principal' });
    const paymentId = payRes.body.data._id;

    let listRes = await request(app).get(`/api/loans/${id}/payments`).set('Authorization', `Bearer ${token}`);
    expect(listRes.body.data.length).toBe(1);

    const delRes = await request(app)
      .delete(`/api/loans/${id}/payments/${paymentId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.loan.pendingPrincipal).toBe(1000);

    listRes = await request(app).get(`/api/loans/${id}/payments`).set('Authorization', `Bearer ${token}`);
    expect(listRes.body.data.length).toBe(0);
  });
});

describe('Loan summary', () => {
  it('GET /api/loans/summary aggregates only active loans', async () => {
    const { token } = await registerAndLogin();

    await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ borrowerName: 'Active1', principalAmount: 1000, dateGiven: monthsAgo(0) });

    const closedRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ borrowerName: 'Closed1', principalAmount: 2000, dateGiven: monthsAgo(0) });
    await request(app)
      .put(`/api/loans/${closedRes.body.data._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'closed' });

    const res = await request(app).get('/api/loans/summary').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.activeCount).toBe(1);
    expect(res.body.data.closedCount).toBe(1);
    expect(res.body.data.totalPrincipal).toBe(1000);
    expect(res.body.data).toHaveProperty('totalPending');
    expect(res.body.data).toHaveProperty('overdueCount');
  });

  it('an overdue loan (past dueDate, unpaid principal) is flagged and counted', async () => {
    const { token } = await registerAndLogin();
    const pastDue = new Date();
    pastDue.setDate(pastDue.getDate() - 10);

    const res = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({
        borrowerName: 'Overdue Borrower',
        principalAmount: 1000,
        dateGiven: monthsAgo(2),
        dueDate: pastDue.toISOString(),
      });

    expect(res.body.data.isOverdue).toBe(true);

    const summaryRes = await request(app).get('/api/loans/summary').set('Authorization', `Bearer ${token}`);
    expect(summaryRes.body.data.overdueCount).toBe(1);
  });
});

describe('Installment repayment plan (fixed weekly/monthly payments + late fee)', () => {
  const installmentLoanPayload = (overrides = {}) => ({
    borrowerName: 'Weekly Borrower',
    principalAmount: 10000,
    repaymentPlan: 'installments',
    installmentAmount: 1250,
    installmentFrequency: 'weekly',
    installmentCount: 10,
    lateFeeAmount: 50,
    dateGiven: daysAgo(21),
    ...overrides,
  });

  it('rejects an installments-plan loan missing installmentAmount/installmentCount (400)', async () => {
    const { token } = await registerAndLogin();

    const res = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ borrowerName: 'Incomplete Plan', principalAmount: 10000, repaymentPlan: 'installments', dateGiven: daysAgo(0) });

    expect(res.status).toBe(400);
  });

  it('computes the fixed weekly schedule and flags every unpaid due date as missed (no payments yet)', async () => {
    const { token } = await registerAndLogin();

    // dateGiven 3 weeks ago -> 3 of the 10 weekly installments (due 14, 7,
    // and 0 days ago) are due as of today; none have been paid.
    const res = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send(installmentLoanPayload());

    expect(res.status).toBe(201);
    expect(res.body.data.installmentsDueSoFar).toBe(3);
    expect(res.body.data.missedInstallmentsCount).toBe(3);
    expect(res.body.data.lateFeeAccrued).toBe(150);
    expect(res.body.data.totalScheduled).toBe(12500);
    expect(res.body.data.pendingPrincipal).toBe(12500);
    expect(res.body.data.pendingInterest).toBe(150);
    expect(res.body.data.totalPending).toBe(12650);
  });

  it('installments paid on or before their own due date do not count as missed', async () => {
    const { token } = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send(installmentLoanPayload());
    const id = createRes.body.data._id;

    // Due dates are ~14, ~7, and ~0 days ago. Pay the first two comfortably
    // ahead of their due dates (1-day margin, so this can never be flaky).
    await request(app)
      .post(`/api/loans/${id}/payments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 1250, type: 'installment', date: daysAgo(15) });
    const payRes = await request(app)
      .post(`/api/loans/${id}/payments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 1250, type: 'installment', date: daysAgo(8) });

    // Only the 3rd (due today, still unpaid) counts as missed.
    expect(payRes.body.loan.missedInstallmentsCount).toBe(1);
    expect(payRes.body.loan.lateFeeAccrued).toBe(50);
    expect(payRes.body.loan.installmentsPaidCount).toBe(2);
    expect(payRes.body.loan.pendingPrincipal).toBe(10000);
  });

  it('a late lump-sum catch-up payment does not retroactively erase late fees already incurred for the missed weeks', async () => {
    const { token } = await registerAndLogin();
    // 5 weeks due (dateGiven 5 weeks ago), still nothing paid.
    const createRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send(installmentLoanPayload({ dateGiven: daysAgo(35) }));
    const id = createRes.body.data._id;
    expect(createRes.body.data.installmentsDueSoFar).toBe(5);
    expect(createRes.body.data.missedInstallmentsCount).toBe(5);

    // Now catch up with a single payment covering 3 installments, dated
    // today (i.e. not backdated to when each installment actually came due).
    const payRes = await request(app)
      .post(`/api/loans/${id}/payments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 3750, type: 'installment' });

    // All 5 stay "missed" - the fee is for having been late at the time,
    // and an un-backdated catch-up payment can't fix that retroactively.
    expect(payRes.body.loan.missedInstallmentsCount).toBe(5);
    expect(payRes.body.loan.lateFeeAccrued).toBe(250);
    expect(payRes.body.loan.pendingPrincipal).toBe(8750);
  });

  it('recording a late-fee payment reduces pendingInterest but not pendingPrincipal', async () => {
    const { token } = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send(installmentLoanPayload());
    const id = createRes.body.data._id;
    expect(createRes.body.data.lateFeeAccrued).toBe(150);

    const payRes = await request(app)
      .post(`/api/loans/${id}/payments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 150, type: 'late_fee' });

    expect(payRes.status).toBe(201);
    expect(payRes.body.loan.pendingInterest).toBe(0);
    expect(payRes.body.loan.pendingPrincipal).toBe(12500);
  });

  it('loan summary aggregates installment-plan and interest-only loans together using the same pending fields', async () => {
    const { token } = await registerAndLogin();

    await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ borrowerName: 'OpenEnded', principalAmount: 5000, dateGiven: daysAgo(0) });

    await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send(installmentLoanPayload());

    const res = await request(app).get('/api/loans/summary').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.activeCount).toBe(2);
    expect(res.body.data.totalPrincipal).toBe(15000);
    // 5000 (open-ended, unpaid) + 12500 (installment plan, unpaid).
    expect(res.body.data.totalPendingPrincipal).toBe(17500);
    // 0 (open-ended, 0 months elapsed) + 150 (3 missed weekly installments).
    expect(res.body.data.totalPendingInterest).toBe(150);
  });
});

describe('Loan direction (money given vs money taken/borrowed)', () => {
  it('defaults a loan to direction "given" when not specified', async () => {
    const { token } = await registerAndLogin();

    const res = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ borrowerName: 'Default Direction', principalAmount: 1000, dateGiven: daysAgo(0) });

    expect(res.body.data.direction).toBe('given');
  });

  it('rejects an invalid direction value (400)', async () => {
    const { token } = await registerAndLogin();

    const res = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ borrowerName: 'Bad Direction', principalAmount: 1000, dateGiven: daysAgo(0), direction: 'sideways' });

    expect(res.status).toBe(400);
  });

  it('GET /api/loans only returns loans matching the requested direction (default "given")', async () => {
    const { token } = await registerAndLogin();

    await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ borrowerName: 'A Borrower', principalAmount: 1000, direction: 'given', dateGiven: daysAgo(0) });
    await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ borrowerName: 'My Bank', principalAmount: 500000, direction: 'taken', dateGiven: daysAgo(0) });

    const givenRes = await request(app).get('/api/loans').set('Authorization', `Bearer ${token}`);
    expect(givenRes.body.data.length).toBe(1);
    expect(givenRes.body.data[0].borrowerName).toBe('A Borrower');

    const takenRes = await request(app).get('/api/loans?direction=taken').set('Authorization', `Bearer ${token}`);
    expect(takenRes.body.data.length).toBe(1);
    expect(takenRes.body.data[0].borrowerName).toBe('My Bank');
  });

  it('GET /api/loans/summary keeps "given" and "taken" totals completely separate', async () => {
    const { token } = await registerAndLogin();

    await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ borrowerName: 'Friend', principalAmount: 2000, direction: 'given', dateGiven: daysAgo(0) });
    await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({ borrowerName: 'Home Loan Bank', principalAmount: 3000000, direction: 'taken', dateGiven: daysAgo(0) });

    const givenSummary = await request(app).get('/api/loans/summary').set('Authorization', `Bearer ${token}`);
    expect(givenSummary.body.data.direction).toBe('given');
    expect(givenSummary.body.data.totalPrincipal).toBe(2000);
    expect(givenSummary.body.data.activeCount).toBe(1);

    const takenSummary = await request(app).get('/api/loans/summary?direction=taken').set('Authorization', `Bearer ${token}`);
    expect(takenSummary.body.data.direction).toBe('taken');
    expect(takenSummary.body.data.totalPrincipal).toBe(3000000);
    expect(takenSummary.body.data.activeCount).toBe(1);
  });

  it('a home-loan-style installment loan taken from a bank computes EMI-style pending amounts correctly', async () => {
    const { token } = await registerAndLogin();

    const res = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${token}`)
      .send({
        borrowerName: 'HDFC Bank',
        direction: 'taken',
        principalAmount: 120000,
        repaymentPlan: 'installments',
        installmentAmount: 10500,
        installmentFrequency: 'monthly',
        installmentCount: 12,
        dateGiven: daysAgo(35), // just over one month ago -> 1 installment due
      });

    expect(res.status).toBe(201);
    expect(res.body.data.direction).toBe('taken');
    expect(res.body.data.installmentsDueSoFar).toBe(1);
    expect(res.body.data.totalScheduled).toBe(126000);
    expect(res.body.data.pendingPrincipal).toBe(126000);
  });
});
