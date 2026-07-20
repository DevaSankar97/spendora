const mongoose = require('mongoose');
const Budget = require('../models/Budget');
const Expense = require('../models/Expense');
const asyncHandler = require('../utils/asyncHandler');

const currentMonth = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${now.getFullYear()}-${month}`;
};

const monthRange = (monthStr) => {
  const [year, month] = monthStr.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 1, 0, 0, 0));
  return { start, end };
};

// @desc    List current user's budgets
// @route   GET /api/budgets
// @access  Private
const getBudgets = asyncHandler(async (req, res) => {
  const budgets = await Budget.find({ user: req.user.id })
    .populate('category', 'name icon color')
    .sort({ month: -1 });

  res.status(200).json({ data: budgets });
});

// @desc    Get budget status (spent/remaining/percentUsed) for a month
// @route   GET /api/budgets/status
// @access  Private
const getBudgetStatus = asyncHandler(async (req, res) => {
  const month = req.query.month || currentMonth();
  const { start, end } = monthRange(month);

  const budgets = await Budget.find({ user: req.user.id, month }).populate('category', 'name icon color');

  // NOTE: Expense.aggregate() bypasses Mongoose's automatic query casting
  // (unlike .find()), so ObjectId fields used in $match MUST be cast
  // explicitly or the match will silently return zero documents.
  const userObjectId = new mongoose.Types.ObjectId(req.user.id);

  const results = await Promise.all(
    budgets.map(async (budget) => {
      const expenseFilter = {
        user: userObjectId,
        date: { $gte: start, $lt: end },
      };
      if (budget.category) {
        expenseFilter.category = new mongoose.Types.ObjectId(budget.category._id || budget.category);
      }

      const agg = await Expense.aggregate([
        { $match: expenseFilter },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);

      const spent = agg.length > 0 ? agg[0].total : 0;
      const percentUsed = budget.monthlyLimit > 0 ? (spent / budget.monthlyLimit) * 100 : 0;

      return {
        _id: budget._id,
        // `category` is a display-ready name string (or "Overall" for a
        // budget with no category) to match how this status/summary shape
        // is rendered directly in the UI - it intentionally differs from
        // the raw populated-object shape returned by GET /api/budgets.
        category: budget.category?.name || 'Overall',
        categoryId: budget.category?._id || null,
        month: budget.month,
        monthlyLimit: budget.monthlyLimit,
        limit: budget.monthlyLimit, // convenience alias used by the frontend
        alertThresholdPercent: budget.alertThresholdPercent,
        spent,
        remaining: budget.monthlyLimit - spent,
        percentUsed: Math.round(percentUsed * 100) / 100,
        isOverBudget: spent > budget.monthlyLimit,
      };
    })
  );

  res.status(200).json({ data: results, month });
});

// @desc    Create a budget
// @route   POST /api/budgets
// @access  Private
const createBudget = asyncHandler(async (req, res) => {
  const { category, monthlyLimit, month, alertThresholdPercent } = req.body;

  const existing = await Budget.findOne({
    user: req.user.id,
    category: category || null,
    month,
  });
  if (existing) {
    res.status(400).json({ message: 'A budget for this category and month already exists' });
    return;
  }

  const budget = await Budget.create({
    user: req.user.id,
    category: category || null,
    monthlyLimit,
    month,
    alertThresholdPercent,
  });

  res.status(201).json({ data: budget });
});

// @desc    Update a budget (own only)
// @route   PUT /api/budgets/:id
// @access  Private
const updateBudget = asyncHandler(async (req, res) => {
  const budget = await Budget.findById(req.params.id);

  if (!budget) {
    res.status(404).json({ message: 'Budget not found' });
    return;
  }

  if (budget.user.toString() !== req.user.id.toString() && req.user.role !== 'admin') {
    res.status(403).json({ message: 'Not authorized to update this budget' });
    return;
  }

  const { category, monthlyLimit, month, alertThresholdPercent } = req.body;
  if (category !== undefined) budget.category = category || null;
  if (monthlyLimit !== undefined) budget.monthlyLimit = monthlyLimit;
  if (month !== undefined) budget.month = month;
  if (alertThresholdPercent !== undefined) budget.alertThresholdPercent = alertThresholdPercent;

  await budget.save();

  res.status(200).json({ data: budget });
});

// @desc    Delete a budget (own only)
// @route   DELETE /api/budgets/:id
// @access  Private
const deleteBudget = asyncHandler(async (req, res) => {
  const budget = await Budget.findById(req.params.id);

  if (!budget) {
    res.status(404).json({ message: 'Budget not found' });
    return;
  }

  if (budget.user.toString() !== req.user.id.toString() && req.user.role !== 'admin') {
    res.status(403).json({ message: 'Not authorized to delete this budget' });
    return;
  }

  await budget.deleteOne();

  res.status(200).json({ message: 'Budget deleted successfully' });
});

module.exports = { getBudgets, getBudgetStatus, createBudget, updateBudget, deleteBudget };
