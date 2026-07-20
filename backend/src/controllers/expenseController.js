const mongoose = require('mongoose');
const Expense = require('../models/Expense');
const asyncHandler = require('../utils/asyncHandler');
const { getReceiptUrl } = require('../middleware/uploadMiddleware');

// @desc    List current user's expenses (with filters + pagination)
// @route   GET /api/expenses
// @access  Private
const getExpenses = asyncHandler(async (req, res) => {
  const { category, dateFrom, dateTo, search } = req.query;
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;

  const filter = { user: req.user.id };

  if (category) filter.category = category;

  if (dateFrom || dateTo) {
    filter.date = {};
    if (dateFrom) filter.date.$gte = new Date(dateFrom);
    if (dateTo) filter.date.$lte = new Date(dateTo);
  }

  if (search) {
    filter.description = { $regex: search, $options: 'i' };
  }

  const totalCount = await Expense.countDocuments(filter);
  const totalPages = Math.max(Math.ceil(totalCount / limit), 1);

  // Sum across EVERY expense matching the current filter, not just the
  // page being returned - without this, the frontend has no way to show
  // an accurate "total" for a filter that matches more rows than fit on
  // one page (it would otherwise have to sum only the up-to-`limit` rows
  // it happens to have in memory, silently under-reporting the total).
  //
  // IMPORTANT: unlike .find(), .aggregate()'s $match does NOT auto-cast
  // string ids to ObjectId, so we build a separate match filter with the
  // ids cast explicitly - reusing `filter` as-is here would silently
  // match zero documents (same gotcha noted in budgetController).
  const matchFilter = { ...filter, user: new mongoose.Types.ObjectId(req.user.id) };
  if (matchFilter.category) {
    matchFilter.category = new mongoose.Types.ObjectId(matchFilter.category);
  }

  const [totalAmountAgg, data] = await Promise.all([
    Expense.aggregate([{ $match: matchFilter }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    Expense.find(filter)
      .populate('category', 'name icon color')
      .populate('paymentMethod', 'name icon color')
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
  ]);
  const totalAmount = totalAmountAgg.length > 0 ? totalAmountAgg[0].total : 0;

  res.status(200).json({ data, page, totalPages, totalCount, totalAmount });
});

// @desc    Create a new expense (JSON or multipart with optional receipt)
// @route   POST /api/expenses
// @access  Private
const createExpense = asyncHandler(async (req, res) => {
  const { amount, category, description, date, paymentMethod, tags } = req.body;

  let parsedTags = tags;
  if (typeof tags === 'string') {
    try {
      parsedTags = JSON.parse(tags);
    } catch (e) {
      parsedTags = tags.split(',').map((t) => t.trim()).filter(Boolean);
    }
  }

  const receiptUrl = await getReceiptUrl(req);

  const expense = await Expense.create({
    user: req.user.id,
    amount,
    category: category || undefined,
    description,
    date: date || undefined,
    paymentMethod: paymentMethod || undefined,
    tags: parsedTags || [],
    receiptUrl,
  });

  res.status(201).json({ data: expense });
});

// @desc    Get a single expense by id (owner or admin only)
// @route   GET /api/expenses/:id
// @access  Private
const getExpenseById = asyncHandler(async (req, res) => {
  const expense = await Expense.findById(req.params.id)
    .populate('category', 'name icon color')
    .populate('paymentMethod', 'name icon color');

  if (!expense) {
    res.status(404).json({ message: 'Expense not found' });
    return;
  }

  if (expense.user.toString() !== req.user.id.toString() && req.user.role !== 'admin') {
    res.status(403).json({ message: 'Not authorized to access this expense' });
    return;
  }

  res.status(200).json({ data: expense });
});

// @desc    Update an expense (owner or admin only)
// @route   PUT /api/expenses/:id
// @access  Private
const updateExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findById(req.params.id);

  if (!expense) {
    res.status(404).json({ message: 'Expense not found' });
    return;
  }

  if (expense.user.toString() !== req.user.id.toString() && req.user.role !== 'admin') {
    res.status(403).json({ message: 'Not authorized to update this expense' });
    return;
  }

  const { amount, category, description, date, paymentMethod, tags } = req.body;

  if (amount !== undefined) expense.amount = amount;
  if (category !== undefined) expense.category = category || null;
  if (description !== undefined) expense.description = description;
  if (date !== undefined) expense.date = date;
  if (paymentMethod !== undefined) expense.paymentMethod = paymentMethod || null;
  if (tags !== undefined) {
    let parsedTags = tags;
    if (typeof tags === 'string') {
      try {
        parsedTags = JSON.parse(tags);
      } catch (e) {
        parsedTags = tags.split(',').map((t) => t.trim()).filter(Boolean);
      }
    }
    expense.tags = parsedTags;
  }
  if (req.file) {
    expense.receiptUrl = await getReceiptUrl(req);
  }

  await expense.save();

  res.status(200).json({ data: expense });
});

// @desc    Delete an expense (owner or admin only)
// @route   DELETE /api/expenses/:id
// @access  Private
const deleteExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findById(req.params.id);

  if (!expense) {
    res.status(404).json({ message: 'Expense not found' });
    return;
  }

  if (expense.user.toString() !== req.user.id.toString() && req.user.role !== 'admin') {
    res.status(403).json({ message: 'Not authorized to delete this expense' });
    return;
  }

  await expense.deleteOne();

  res.status(200).json({ message: 'Expense deleted successfully' });
});

module.exports = {
  getExpenses,
  createExpense,
  getExpenseById,
  updateExpense,
  deleteExpense,
};
