const Loan = require('../models/Loan');
const LoanPayment = require('../models/LoanPayment');
const asyncHandler = require('../utils/asyncHandler');
const { computeLoanStatus, serializeLoanWithStatus } = require('../services/loanService');

const isOwner = (doc, req) =>
  doc.user.toString() === req.user.id.toString() || req.user.role === 'admin';

// @desc    List the current user's loans (optionally filtered by status or
//          a borrower-name search), each with computed interest/pending
//          fields.
// @route   GET /api/loans
// @access  Private
const getLoans = asyncHandler(async (req, res) => {
  const { status, search, direction } = req.query;
  // Defaults to 'given' (money you've lent out) - matches every loan
  // created before the 'taken' direction existed, so old data and old
  // frontend calls without this param keep behaving exactly as before.
  const filter = { user: req.user.id, direction: direction || 'given' };
  if (status) filter.status = status;
  if (search) filter.borrowerName = { $regex: search, $options: 'i' };

  const loans = await Loan.find(filter).sort({ createdAt: -1 });
  const data = await Promise.all(loans.map((loan) => serializeLoanWithStatus(loan)));

  res.status(200).json({ data });
});

// @desc    Get a single loan with computed fields and its payment history
// @route   GET /api/loans/:id
// @access  Private
const getLoanById = asyncHandler(async (req, res) => {
  const loan = await Loan.findById(req.params.id);
  if (!loan) {
    res.status(404).json({ message: 'Loan not found' });
    return;
  }
  if (!isOwner(loan, req)) {
    res.status(403).json({ message: 'Not authorized to access this loan' });
    return;
  }

  const payments = await LoanPayment.find({ loan: loan._id }).sort({ date: -1 });
  const status = computeLoanStatus(loan, payments);

  res.status(200).json({ data: { ...loan.toObject(), ...status, payments } });
});

// @desc    Create a loan (money lent to someone)
// @route   POST /api/loans
// @access  Private
const createLoan = asyncHandler(async (req, res) => {
  const {
    direction,
    borrowerName,
    borrowerContact,
    principalAmount,
    repaymentPlan,
    interestType,
    interestRate,
    installmentAmount,
    installmentFrequency,
    installmentCount,
    lateFeeAmount,
    dateGiven,
    dueDate,
    interestDueDay,
    notes,
  } = req.body;

  if (repaymentPlan === 'installments' && (!installmentAmount || !installmentCount)) {
    res.status(400).json({
      message: 'installmentAmount and installmentCount are required when repaymentPlan is "installments"',
    });
    return;
  }

  const loan = await Loan.create({
    user: req.user.id,
    direction: direction || undefined,
    borrowerName,
    borrowerContact,
    principalAmount,
    repaymentPlan: repaymentPlan || undefined,
    interestType: interestType || undefined,
    interestRate: interestRate ?? undefined,
    installmentAmount: installmentAmount ?? null,
    installmentFrequency: installmentFrequency || undefined,
    installmentCount: installmentCount ?? null,
    lateFeeAmount: lateFeeAmount ?? undefined,
    dateGiven,
    dueDate: dueDate || null,
    interestDueDay: interestDueDay ?? null,
    notes,
  });

  const data = await serializeLoanWithStatus(loan);
  res.status(201).json({ data });
});

// @desc    Update a loan (own only, unless admin)
// @route   PUT /api/loans/:id
// @access  Private
const updateLoan = asyncHandler(async (req, res) => {
  const loan = await Loan.findById(req.params.id);
  if (!loan) {
    res.status(404).json({ message: 'Loan not found' });
    return;
  }
  if (!isOwner(loan, req)) {
    res.status(403).json({ message: 'Not authorized to update this loan' });
    return;
  }

  const {
    direction,
    borrowerName,
    borrowerContact,
    principalAmount,
    repaymentPlan,
    interestType,
    interestRate,
    installmentAmount,
    installmentFrequency,
    installmentCount,
    lateFeeAmount,
    dateGiven,
    dueDate,
    interestDueDay,
    status,
    notes,
  } = req.body;

  const nextRepaymentPlan = repaymentPlan !== undefined ? repaymentPlan : loan.repaymentPlan;
  const nextInstallmentAmount = installmentAmount !== undefined ? installmentAmount : loan.installmentAmount;
  const nextInstallmentCount = installmentCount !== undefined ? installmentCount : loan.installmentCount;
  if (nextRepaymentPlan === 'installments' && (!nextInstallmentAmount || !nextInstallmentCount)) {
    res.status(400).json({
      message: 'installmentAmount and installmentCount are required when repaymentPlan is "installments"',
    });
    return;
  }

  if (direction !== undefined) loan.direction = direction;
  if (borrowerName !== undefined) loan.borrowerName = borrowerName;
  if (borrowerContact !== undefined) loan.borrowerContact = borrowerContact;
  if (principalAmount !== undefined) loan.principalAmount = principalAmount;
  if (repaymentPlan !== undefined) loan.repaymentPlan = repaymentPlan;
  if (interestType !== undefined) loan.interestType = interestType;
  if (interestRate !== undefined) loan.interestRate = interestRate;
  if (installmentAmount !== undefined) loan.installmentAmount = installmentAmount;
  if (installmentFrequency !== undefined) loan.installmentFrequency = installmentFrequency;
  if (installmentCount !== undefined) loan.installmentCount = installmentCount;
  if (lateFeeAmount !== undefined) loan.lateFeeAmount = lateFeeAmount;
  if (dateGiven !== undefined) loan.dateGiven = dateGiven;
  if (dueDate !== undefined) loan.dueDate = dueDate || null;
  if (interestDueDay !== undefined) loan.interestDueDay = interestDueDay || null;
  if (status !== undefined) loan.status = status;
  if (notes !== undefined) loan.notes = notes;

  await loan.save();

  const data = await serializeLoanWithStatus(loan);
  res.status(200).json({ data });
});

// @desc    Delete a loan and all of its payment history (own only, unless admin)
// @route   DELETE /api/loans/:id
// @access  Private
const deleteLoan = asyncHandler(async (req, res) => {
  const loan = await Loan.findById(req.params.id);
  if (!loan) {
    res.status(404).json({ message: 'Loan not found' });
    return;
  }
  if (!isOwner(loan, req)) {
    res.status(403).json({ message: 'Not authorized to delete this loan' });
    return;
  }

  await LoanPayment.deleteMany({ loan: loan._id });
  await loan.deleteOne();

  res.status(200).json({ message: 'Loan deleted successfully' });
});

// @desc    Platform-agnostic summary across all of the current user's loans
//          (for the Loans page header cards)
// @route   GET /api/loans/summary
// @access  Private
const getLoanSummary = asyncHandler(async (req, res) => {
  // Defaults to 'given', same reasoning as getLoans above - a 'given' and
  // a 'taken' loan should never be blended into one total, since one is an
  // asset owed to you and the other is a liability you owe.
  const direction = req.query.direction === 'taken' ? 'taken' : 'given';
  const loans = await Loan.find({ user: req.user.id, direction });
  const statuses = await Promise.all(
    loans.map(async (loan) => {
      const payments = await LoanPayment.find({ loan: loan._id });
      return { loan, status: computeLoanStatus(loan, payments) };
    })
  );

  const activeLoans = statuses.filter((s) => s.loan.status === 'active');

  const totals = activeLoans.reduce(
    (acc, { loan, status }) => ({
      totalPrincipal: acc.totalPrincipal + loan.principalAmount,
      totalPendingPrincipal: acc.totalPendingPrincipal + status.pendingPrincipal,
      totalPendingInterest: acc.totalPendingInterest + status.pendingInterest,
    }),
    { totalPrincipal: 0, totalPendingPrincipal: 0, totalPendingInterest: 0 }
  );

  res.status(200).json({
    data: {
      direction,
      activeCount: activeLoans.length,
      closedCount: statuses.length - activeLoans.length,
      overdueCount: activeLoans.filter((s) => s.status.isOverdue).length,
      totalPrincipal: totals.totalPrincipal,
      totalPendingPrincipal: totals.totalPendingPrincipal,
      totalPendingInterest: totals.totalPendingInterest,
      totalPending: totals.totalPendingPrincipal + totals.totalPendingInterest,
    },
  });
});

// @desc    List payments recorded against a loan (own only, unless admin)
// @route   GET /api/loans/:id/payments
// @access  Private
const getLoanPayments = asyncHandler(async (req, res) => {
  const loan = await Loan.findById(req.params.id);
  if (!loan) {
    res.status(404).json({ message: 'Loan not found' });
    return;
  }
  if (!isOwner(loan, req)) {
    res.status(403).json({ message: 'Not authorized to access this loan' });
    return;
  }

  const payments = await LoanPayment.find({ loan: loan._id }).sort({ date: -1 });
  res.status(200).json({ data: payments });
});

// @desc    Record a payment (interest or principal) against a loan
// @route   POST /api/loans/:id/payments
// @access  Private
const createLoanPayment = asyncHandler(async (req, res) => {
  const loan = await Loan.findById(req.params.id);
  if (!loan) {
    res.status(404).json({ message: 'Loan not found' });
    return;
  }
  if (!isOwner(loan, req)) {
    res.status(403).json({ message: 'Not authorized to record a payment on this loan' });
    return;
  }

  const { amount, type, date, notes } = req.body;

  const payment = await LoanPayment.create({
    loan: loan._id,
    user: loan.user,
    amount,
    type,
    date: date || undefined,
    notes,
  });

  const status = await serializeLoanWithStatus(loan);
  res.status(201).json({ data: payment, loan: status });
});

// @desc    Delete a payment (undo a mistaken entry)
// @route   DELETE /api/loans/:id/payments/:paymentId
// @access  Private
const deleteLoanPayment = asyncHandler(async (req, res) => {
  const loan = await Loan.findById(req.params.id);
  if (!loan) {
    res.status(404).json({ message: 'Loan not found' });
    return;
  }
  if (!isOwner(loan, req)) {
    res.status(403).json({ message: 'Not authorized to modify this loan' });
    return;
  }

  const payment = await LoanPayment.findOne({ _id: req.params.paymentId, loan: loan._id });
  if (!payment) {
    res.status(404).json({ message: 'Payment not found' });
    return;
  }

  await payment.deleteOne();

  const status = await serializeLoanWithStatus(loan);
  res.status(200).json({ message: 'Payment deleted successfully', loan: status });
});

module.exports = {
  getLoans,
  getLoanById,
  createLoan,
  updateLoan,
  deleteLoan,
  getLoanSummary,
  getLoanPayments,
  createLoanPayment,
  deleteLoanPayment,
};
