const SplitExpense = require('../models/SplitExpense');
const SplitExpensePayment = require('../models/SplitExpensePayment');
const asyncHandler = require('../utils/asyncHandler');
const { computeSplitExpenseStatus, serializeSplitExpenseWithStatus, round2 } = require('../services/splitExpenseService');

const isOwner = (doc, req) =>
  doc.user.toString() === req.user.id.toString() || req.user.role === 'admin';

// Resolves each participant's shareAmount from totalAmount + splitType.
// 'equal': totalAmount divided evenly across participants (the last one
// absorbs any rounding remainder so shares sum exactly to totalAmount).
// 'custom': shareAmount is used exactly as provided (validated by the
// caller to already sum to totalAmount).
const resolveParticipantShares = (totalAmount, splitType, participants) => {
  if (splitType === 'custom') {
    return participants.map((p) => ({ name: p.name, contact: p.contact || '', shareAmount: p.shareAmount }));
  }
  const equalShare = round2(totalAmount / participants.length);
  return participants.map((p, idx) => ({
    name: p.name,
    contact: p.contact || '',
    shareAmount:
      idx === participants.length - 1
        ? round2(totalAmount - equalShare * (participants.length - 1))
        : equalShare,
  }));
};

const sharesSumMatches = (totalAmount, shares) => {
  const sum = round2(shares.reduce((s, p) => s + p.shareAmount, 0));
  return Math.abs(sum - round2(totalAmount)) < 0.01;
};

// @desc    List the current user's split expenses (optionally filtered by
//          status), each with computed per-participant/overall totals.
// @route   GET /api/split-expenses
// @access  Private
const getSplitExpenses = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = { user: req.user.id };
  if (status) filter.status = status;

  const expenses = await SplitExpense.find(filter).sort({ createdAt: -1 });
  const data = await Promise.all(expenses.map((e) => serializeSplitExpenseWithStatus(e)));

  res.status(200).json({ data });
});

// @desc    Get a single split expense with computed fields and its
//          payment history.
// @route   GET /api/split-expenses/:id
// @access  Private
const getSplitExpenseById = asyncHandler(async (req, res) => {
  const expense = await SplitExpense.findById(req.params.id);
  if (!expense) {
    res.status(404).json({ message: 'Split expense not found' });
    return;
  }
  if (!isOwner(expense, req)) {
    res.status(403).json({ message: 'Not authorized to access this split expense' });
    return;
  }

  const payments = await SplitExpensePayment.find({ splitExpense: expense._id }).sort({ date: -1 });
  const status = computeSplitExpenseStatus(expense, payments);

  res.status(200).json({ data: { ...expense.toObject(), ...status, payments } });
});

// @desc    Create a split expense (money you paid that others owe you a
//          share of).
// @route   POST /api/split-expenses
// @access  Private
const createSplitExpense = asyncHandler(async (req, res) => {
  const { description, totalAmount, date, splitType, participants, notes } = req.body;
  const resolvedType = splitType || 'equal';
  const shares = resolveParticipantShares(totalAmount, resolvedType, participants);

  if (resolvedType === 'custom' && !sharesSumMatches(totalAmount, shares)) {
    res.status(400).json({ message: 'Participant shares must add up to the total amount' });
    return;
  }

  const expense = await SplitExpense.create({
    user: req.user.id,
    description,
    totalAmount,
    date: date || undefined,
    splitType: resolvedType,
    participants: shares,
    notes,
  });

  const data = await serializeSplitExpenseWithStatus(expense);
  res.status(201).json({ data });
});

// @desc    Update a split expense (own only, unless admin). Re-resolves
//          participant shares if totalAmount/splitType/participants change.
// @route   PUT /api/split-expenses/:id
// @access  Private
const updateSplitExpense = asyncHandler(async (req, res) => {
  const expense = await SplitExpense.findById(req.params.id);
  if (!expense) {
    res.status(404).json({ message: 'Split expense not found' });
    return;
  }
  if (!isOwner(expense, req)) {
    res.status(403).json({ message: 'Not authorized to update this split expense' });
    return;
  }

  const { description, totalAmount, date, splitType, participants, notes, status } = req.body;

  const nextTotalAmount = totalAmount !== undefined ? totalAmount : expense.totalAmount;
  const nextSplitType = splitType !== undefined ? splitType : expense.splitType;
  const nextParticipantsInput =
    participants !== undefined
      ? participants
      : expense.participants.map((p) => ({ name: p.name, contact: p.contact, shareAmount: p.shareAmount }));

  if (participants !== undefined || totalAmount !== undefined || splitType !== undefined) {
    const shares = resolveParticipantShares(nextTotalAmount, nextSplitType, nextParticipantsInput);
    if (nextSplitType === 'custom' && !sharesSumMatches(nextTotalAmount, shares)) {
      res.status(400).json({ message: 'Participant shares must add up to the total amount' });
      return;
    }
    expense.participants = shares;
    expense.splitType = nextSplitType;
    expense.totalAmount = nextTotalAmount;
  }

  if (description !== undefined) expense.description = description;
  if (date !== undefined) expense.date = date;
  if (notes !== undefined) expense.notes = notes;
  if (status !== undefined) expense.status = status;

  await expense.save();

  const data = await serializeSplitExpenseWithStatus(expense);
  res.status(200).json({ data });
});

// @desc    Delete a split expense and all of its payment history (own
//          only, unless admin).
// @route   DELETE /api/split-expenses/:id
// @access  Private
const deleteSplitExpense = asyncHandler(async (req, res) => {
  const expense = await SplitExpense.findById(req.params.id);
  if (!expense) {
    res.status(404).json({ message: 'Split expense not found' });
    return;
  }
  if (!isOwner(expense, req)) {
    res.status(403).json({ message: 'Not authorized to delete this split expense' });
    return;
  }

  await SplitExpensePayment.deleteMany({ splitExpense: expense._id });
  await expense.deleteOne();

  res.status(200).json({ message: 'Split expense deleted successfully' });
});

// @desc    Summary across all of the current user's split expenses (for
//          the list page header cards).
// @route   GET /api/split-expenses/summary
// @access  Private
const getSplitExpenseSummary = asyncHandler(async (req, res) => {
  const expenses = await SplitExpense.find({ user: req.user.id });
  const statuses = await Promise.all(
    expenses.map(async (expense) => {
      const payments = await SplitExpensePayment.find({ splitExpense: expense._id });
      return { expense, status: computeSplitExpenseStatus(expense, payments) };
    })
  );

  const openOnes = statuses.filter((s) => s.expense.status === 'open');
  const totalOwedToYou = round2(openOnes.reduce((sum, s) => sum + s.status.totalPending, 0));

  res.status(200).json({
    data: {
      openCount: openOnes.length,
      settledCount: statuses.length - openOnes.length,
      totalOwedToYou,
    },
  });
});

// @desc    List payments recorded against a split expense.
// @route   GET /api/split-expenses/:id/payments
// @access  Private
const getSplitExpensePayments = asyncHandler(async (req, res) => {
  const expense = await SplitExpense.findById(req.params.id);
  if (!expense) {
    res.status(404).json({ message: 'Split expense not found' });
    return;
  }
  if (!isOwner(expense, req)) {
    res.status(403).json({ message: 'Not authorized to access this split expense' });
    return;
  }

  const payments = await SplitExpensePayment.find({ splitExpense: expense._id }).sort({ date: -1 });
  res.status(200).json({ data: payments });
});

// @desc    Record a payment from one participant toward their share.
//          Auto-flips the expense's status between open/settled based on
//          whether anyone still owes anything after this payment.
// @route   POST /api/split-expenses/:id/payments
// @access  Private
const createSplitExpensePayment = asyncHandler(async (req, res) => {
  const expense = await SplitExpense.findById(req.params.id);
  if (!expense) {
    res.status(404).json({ message: 'Split expense not found' });
    return;
  }
  if (!isOwner(expense, req)) {
    res.status(403).json({ message: 'Not authorized to record a payment on this split expense' });
    return;
  }

  const { participantId, amount, date, notes } = req.body;
  const participant = expense.participants.find((p) => p._id.toString() === participantId);
  if (!participant) {
    res.status(400).json({ message: 'That participant does not exist on this split expense' });
    return;
  }

  const payment = await SplitExpensePayment.create({
    splitExpense: expense._id,
    participantId: participant._id,
    user: expense.user,
    amount,
    date: date || undefined,
    notes,
  });

  const payments = await SplitExpensePayment.find({ splitExpense: expense._id });
  const status = computeSplitExpenseStatus(expense, payments);
  if (status.isSettled !== (expense.status === 'settled')) {
    expense.status = status.isSettled ? 'settled' : 'open';
    await expense.save();
  }

  res.status(201).json({ data: payment, splitExpense: { ...expense.toObject(), ...status } });
});

// @desc    Delete a payment (undo a mistaken entry). Re-opens the expense
//          if it had been auto-settled and this undo makes it pending
//          again.
// @route   DELETE /api/split-expenses/:id/payments/:paymentId
// @access  Private
const deleteSplitExpensePayment = asyncHandler(async (req, res) => {
  const expense = await SplitExpense.findById(req.params.id);
  if (!expense) {
    res.status(404).json({ message: 'Split expense not found' });
    return;
  }
  if (!isOwner(expense, req)) {
    res.status(403).json({ message: 'Not authorized to modify this split expense' });
    return;
  }

  const payment = await SplitExpensePayment.findOne({ _id: req.params.paymentId, splitExpense: expense._id });
  if (!payment) {
    res.status(404).json({ message: 'Payment not found' });
    return;
  }
  await payment.deleteOne();

  const payments = await SplitExpensePayment.find({ splitExpense: expense._id });
  const status = computeSplitExpenseStatus(expense, payments);
  if (status.isSettled !== (expense.status === 'settled')) {
    expense.status = status.isSettled ? 'settled' : 'open';
    await expense.save();
  }

  res.status(200).json({ message: 'Payment deleted successfully', splitExpense: { ...expense.toObject(), ...status } });
});

module.exports = {
  getSplitExpenses,
  getSplitExpenseById,
  createSplitExpense,
  updateSplitExpense,
  deleteSplitExpense,
  getSplitExpenseSummary,
  getSplitExpensePayments,
  createSplitExpensePayment,
  deleteSplitExpensePayment,
};
