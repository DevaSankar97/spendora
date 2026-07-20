const LoanPayment = require('../models/LoanPayment');

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Full calendar months elapsed between `fromDate` and `toDate`, counting a
 * month as complete only once the day-of-month has passed (e.g. lent on
 * Jan 15: on Feb 10 that's 0 full months elapsed; on Feb 20 that's 1).
 * Never negative.
 */
const monthsElapsed = (fromDate, toDate = new Date()) => {
  const from = new Date(fromDate);
  const to = new Date(toDate);
  let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  if (to.getDate() < from.getDate()) {
    months -= 1;
  }
  return Math.max(months, 0);
};

/**
 * The next date interest is expected, based on `interestDueDay` (1-31).
 * Returns null if the loan has no interest or no due day configured.
 * Clamps to the last day of the month for months shorter than the
 * configured day (e.g. due day 31 in February -> the 28th/29th).
 */
const computeNextInterestDueDate = (loan) => {
  if (loan.interestType === 'none' || !loan.interestDueDay) return null;

  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth();
  if (now.getDate() > loan.interestDueDay) {
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }
  const lastDayOfMonth = new Date(year, month + 1, 0).getDate();
  const day = Math.min(loan.interestDueDay, lastDayOfMonth);
  return new Date(year, month, day);
};

/**
 * Simple-interest accrual on the ORIGINAL principal (not a reducing
 * balance, and not compounding). This is a deliberate simplification that
 * matches how informal/personal lending interest is usually talked about
 * ("2% a month on what I gave you") rather than an amortized loan product.
 * See docs/RECOMMENDATIONS.md for the reasoning and its limits.
 */
const computeInterestAccrued = (loan, months) => {
  if (loan.interestType === 'percent_monthly') {
    return loan.principalAmount * (loan.interestRate / 100) * months;
  }
  if (loan.interestType === 'fixed_monthly') {
    return loan.interestRate * months;
  }
  return 0;
};

/**
 * The full schedule of installment due dates for an 'installments' plan
 * loan: N periods (weekly or monthly) starting one period after
 * dateGiven, e.g. lent on a Sunday with weekly installments -> due dates
 * are the following 10 Sundays, not the day it was given.
 */
const addPeriod = (date, frequency, periods) => {
  const d = new Date(date);
  if (frequency === 'monthly') {
    const day = d.getDate();
    d.setDate(1); // avoid month-end overflow while adding months
    d.setMonth(d.getMonth() + periods);
    const lastDayOfMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, lastDayOfMonth));
    return d;
  }
  d.setDate(d.getDate() + 7 * periods);
  return d;
};

const computeInstallmentSchedule = (loan) => {
  const count = loan.installmentCount || 0;
  const schedule = [];
  for (let i = 1; i <= count; i += 1) {
    schedule.push({ index: i, dueDate: addPeriod(loan.dateGiven, loan.installmentFrequency, i) });
  }
  return schedule;
};

/**
 * Installment-plan status: a FIXED schedule of due dates (missing one
 * never pushes the others out - the borrower just owes more than one
 * installment the next time they pay).
 *
 * Late fee rule: for each due date, check whether cumulative installment
 * payments RECEIVED BY that due date already covered it. If not, that
 * installment is permanently counted as "missed" and adds one flat,
 * one-time late fee - catching up later with a lump payment does not
 * erase a fee that was already incurred, because the fee is for having
 * been late at the time, not an ongoing "currently behind" counter (that
 * would let someone dodge every fee just by paying everything at once at
 * the end). See docs/RECOMMENDATIONS.md for the exact rule.
 */
const computeInstallmentStatus = (loan, payments, now = new Date()) => {
  const schedule = computeInstallmentSchedule(loan);
  const installmentAmount = loan.installmentAmount || 0;
  const count = loan.installmentCount || 0;

  const installmentsDueSoFar = schedule.filter((s) => s.dueDate <= now).length;

  const installmentPayments = payments
    .filter((p) => p.type === 'installment')
    .map((p) => ({ date: new Date(p.date), amount: p.amount }))
    .sort((a, b) => a.date - b.date);
  const totalInstallmentPaid = installmentPayments.reduce((sum, p) => sum + p.amount, 0);
  const totalLateFeePaid = payments
    .filter((p) => p.type === 'late_fee')
    .reduce((sum, p) => sum + p.amount, 0);

  let missedInstallmentsCount = 0;
  for (let i = 1; i <= installmentsDueSoFar; i += 1) {
    const dueDate = schedule[i - 1].dueDate;
    const paidByDueDate = installmentPayments
      .filter((p) => p.date <= dueDate)
      .reduce((sum, p) => sum + p.amount, 0);
    if (paidByDueDate < i * installmentAmount) {
      missedInstallmentsCount += 1;
    }
  }
  const lateFeeAccrued = missedInstallmentsCount * (loan.lateFeeAmount || 0);

  // Payments are assumed to cover the earliest-due installments first -
  // used only for the "N of M paid" progress figure and the next-due-date
  // pointer, not for late-fee purposes (see above).
  const installmentsPaidCount = installmentAmount > 0
    ? Math.floor((totalInstallmentPaid + Number.EPSILON) / installmentAmount)
    : 0;

  const totalScheduled = installmentAmount * count;
  const pendingOverall = Math.max(totalScheduled - totalInstallmentPaid, 0);
  const pendingLateFee = Math.max(lateFeeAccrued - totalLateFeePaid, 0);

  const nextIndex = installmentsPaidCount + 1;
  const nextEntry = schedule.find((s) => s.index === nextIndex);
  const nextInstallmentDueDate = installmentsPaidCount >= count ? null : nextEntry?.dueDate || null;

  return {
    installmentsDueSoFar,
    installmentsPaidCount,
    installmentCount: count,
    missedInstallmentsCount,
    totalScheduled: round2(totalScheduled),
    lateFeeAccrued: round2(lateFeeAccrued),
    nextInstallmentDueDate,
    isOverdue: missedInstallmentsCount > 0,
    // Reuse the interest_only plan's field names for the cross-cutting
    // fields (pendingPrincipal/pendingInterest/totalPending/etc.) so
    // getLoanSummary's aggregation across a mixed portfolio of both plan
    // types works with zero changes - see loanController.getLoanSummary.
    pendingPrincipal: round2(pendingOverall),
    pendingInterest: round2(pendingLateFee),
    totalPrincipalPaid: round2(totalInstallmentPaid),
    totalInterestPaid: round2(totalLateFeePaid),
    totalPending: round2(pendingOverall + pendingLateFee),
  };
};

/**
 * Given a Loan document and its LoanPayment history, returns the computed,
 * display-ready fields used everywhere a loan is returned from the API.
 */
const computeLoanStatus = (loan, payments) => {
  const months = monthsElapsed(loan.dateGiven);

  if (loan.repaymentPlan === 'installments') {
    return {
      monthsElapsed: months,
      ...computeInstallmentStatus(loan, payments),
    };
  }

  const interestAccrued = computeInterestAccrued(loan, months);

  const totalInterestPaid = payments
    .filter((p) => p.type === 'interest')
    .reduce((sum, p) => sum + p.amount, 0);
  const totalPrincipalPaid = payments
    .filter((p) => p.type === 'principal')
    .reduce((sum, p) => sum + p.amount, 0);

  const pendingPrincipal = Math.max(loan.principalAmount - totalPrincipalPaid, 0);
  const pendingInterest = Math.max(interestAccrued - totalInterestPaid, 0);
  const isOverdue = Boolean(loan.dueDate && new Date(loan.dueDate) < new Date() && pendingPrincipal > 0);

  return {
    monthsElapsed: months,
    interestAccrued: round2(interestAccrued),
    totalInterestPaid: round2(totalInterestPaid),
    totalPrincipalPaid: round2(totalPrincipalPaid),
    pendingPrincipal: round2(pendingPrincipal),
    pendingInterest: round2(pendingInterest),
    totalPending: round2(pendingPrincipal + pendingInterest),
    nextInterestDueDate: computeNextInterestDueDate(loan),
    isOverdue,
  };
};

/**
 * Fetches payments and returns a plain object combining the loan's own
 * fields with its computed status fields - the shape returned by every
 * loans endpoint.
 */
const serializeLoanWithStatus = async (loanDoc) => {
  const payments = await LoanPayment.find({ loan: loanDoc._id });
  const status = computeLoanStatus(loanDoc, payments);
  return { ...loanDoc.toObject(), ...status };
};

module.exports = {
  monthsElapsed,
  computeNextInterestDueDate,
  computeInterestAccrued,
  computeInstallmentSchedule,
  computeInstallmentStatus,
  computeLoanStatus,
  serializeLoanWithStatus,
  round2,
};
