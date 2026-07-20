const RecurringExpense = require('../models/RecurringExpense');
const asyncHandler = require('../utils/asyncHandler');
const { generateDueRecurringExpenses } = require('../services/recurringService');

// @desc    List current user's recurring expenses
// @route   GET /api/recurring
// @access  Private
const getRecurringExpenses = asyncHandler(async (req, res) => {
  const recurring = await RecurringExpense.find({ user: req.user.id })
    .populate('category', 'name icon color')
    .populate('paymentMethod', 'name icon color')
    .sort({ nextRunDate: 1 });

  res.status(200).json({ data: recurring });
});

// @desc    Create a recurring expense
// @route   POST /api/recurring
// @access  Private
const createRecurringExpense = asyncHandler(async (req, res) => {
  const { amount, category, paymentMethod, description, frequency, startDate } = req.body;

  const start = new Date(startDate);

  const recurring = await RecurringExpense.create({
    user: req.user.id,
    amount,
    category: category || undefined,
    paymentMethod: paymentMethod || undefined,
    description,
    frequency,
    startDate: start,
    nextRunDate: start,
  });

  res.status(201).json({ data: recurring });
});

// @desc    Update a recurring expense (own only)
// @route   PUT /api/recurring/:id
// @access  Private
const updateRecurringExpense = asyncHandler(async (req, res) => {
  const recurring = await RecurringExpense.findById(req.params.id);

  if (!recurring) {
    res.status(404).json({ message: 'Recurring expense not found' });
    return;
  }

  if (recurring.user.toString() !== req.user.id.toString() && req.user.role !== 'admin') {
    res.status(403).json({ message: 'Not authorized to update this recurring expense' });
    return;
  }

  const {
    amount,
    category,
    paymentMethod,
    description,
    frequency,
    startDate,
    nextRunDate,
    isActive,
  } = req.body;
  if (amount !== undefined) recurring.amount = amount;
  if (category !== undefined) recurring.category = category || null;
  if (paymentMethod !== undefined) recurring.paymentMethod = paymentMethod || null;
  if (description !== undefined) recurring.description = description;
  if (frequency !== undefined) recurring.frequency = frequency;
  if (startDate !== undefined) recurring.startDate = startDate;
  if (nextRunDate !== undefined) recurring.nextRunDate = nextRunDate;
  if (isActive !== undefined) recurring.isActive = isActive;

  await recurring.save();

  res.status(200).json({ data: recurring });
});

// @desc    Delete a recurring expense (own only)
// @route   DELETE /api/recurring/:id
// @access  Private
const deleteRecurringExpense = asyncHandler(async (req, res) => {
  const recurring = await RecurringExpense.findById(req.params.id);

  if (!recurring) {
    res.status(404).json({ message: 'Recurring expense not found' });
    return;
  }

  if (recurring.user.toString() !== req.user.id.toString() && req.user.role !== 'admin') {
    res.status(403).json({ message: 'Not authorized to delete this recurring expense' });
    return;
  }

  await recurring.deleteOne();

  res.status(200).json({ message: 'Recurring expense deleted successfully' });
});

// @desc    Generate due expenses from active recurring items
// @route   POST /api/recurring/generate-due
// @access  Private
const generateDueExpenses = asyncHandler(async (req, res) => {
  const result = await generateDueRecurringExpenses({ user: req.user.id });

  res.status(200).json(result);
});

module.exports = {
  getRecurringExpenses,
  createRecurringExpense,
  updateRecurringExpense,
  deleteRecurringExpense,
  generateDueExpenses,
};
