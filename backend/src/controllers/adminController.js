const mongoose = require('mongoose');
const User = require('../models/User');
const Expense = require('../models/Expense');
const Category = require('../models/Category');
const PaymentMethod = require('../models/PaymentMethod');
const InterestPreset = require('../models/InterestPreset');
const asyncHandler = require('../utils/asyncHandler');

// @desc    List users, searchable + paginated
// @route   GET /api/admin/users
// @access  Private/Admin
const getUsers = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;

  const filter = {};
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  const totalCount = await User.countDocuments(filter);
  const totalPages = Math.max(Math.ceil(totalCount / limit), 1);

  const users = await User.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  res.status(200).json({ data: users, page, totalPages, totalCount });
});

// @desc    Update a user's isActive and/or role
// @route   PUT /api/admin/users/:id
// @access  Private/Admin
const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404).json({ message: 'User not found' });
    return;
  }

  const { isActive, role } = req.body;
  if (isActive !== undefined) user.isActive = isActive;
  if (role !== undefined) {
    if (!['user', 'admin'].includes(role)) {
      res.status(400).json({ message: 'role must be either "user" or "admin"' });
      return;
    }
    user.role = role;
  }

  await user.save();

  res.status(200).json({ data: user });
});

// @desc    Delete a user (cannot delete self)
// @route   DELETE /api/admin/users/:id
// @access  Private/Admin
const deleteUser = asyncHandler(async (req, res) => {
  if (req.params.id === req.user.id.toString()) {
    res.status(400).json({ message: 'Admins cannot delete their own account' });
    return;
  }

  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404).json({ message: 'User not found' });
    return;
  }

  await user.deleteOne();

  res.status(200).json({ message: 'User deleted successfully' });
});

// @desc    Platform-wide stats
// @route   GET /api/admin/stats
// @access  Private/Admin
const getStats = asyncHandler(async (req, res) => {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const prevMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    totalExpenses,
    totalExpensesAgg,
    monthAgg,
    prevMonthAgg,
    topCategoriesAgg,
    newUsersThisWeek,
  ] = await Promise.all([
    User.countDocuments({}),
    Expense.countDocuments({}),
    Expense.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]),
    Expense.aggregate([
      { $match: { date: { $gte: monthStart, $lt: monthEnd } } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    Expense.aggregate([
      { $match: { date: { $gte: prevMonthStart, $lt: monthStart } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Expense.aggregate([
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
      { $sort: { total: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'categories',
          localField: '_id',
          foreignField: '_id',
          as: 'categoryInfo',
        },
      },
      {
        $project: {
          _id: 0,
          category: { $ifNull: [{ $arrayElemAt: ['$categoryInfo.name', 0] }, 'Uncategorized'] },
          categoryId: '$_id',
          amount: '$total',
        },
      },
    ]),
    User.countDocuments({ createdAt: { $gte: weekAgo } }),
  ]);

  const thisMonthTotal = monthAgg.length > 0 ? monthAgg[0].total : 0;
  const prevMonthTotal = prevMonthAgg.length > 0 ? prevMonthAgg[0].total : 0;

  let momGrowthPct = 0;
  if (prevMonthTotal > 0) {
    momGrowthPct = Math.round(((thisMonthTotal - prevMonthTotal) / prevMonthTotal) * 10000) / 100;
  } else if (thisMonthTotal > 0) {
    momGrowthPct = 100;
  }

  res.status(200).json({
    totalUsers,
    totalExpenses,
    totalExpensesAmount: totalExpensesAgg.length > 0 ? totalExpensesAgg[0].total : 0,
    expensesThisMonth: {
      count: monthAgg.length > 0 ? monthAgg[0].count : 0,
      total: thisMonthTotal,
    },
    momGrowthPct,
    topCategories: topCategoriesAgg,
    newUsersThisWeek,
  });
});

// @desc    All users' expenses, paginated + filterable
// @route   GET /api/admin/expenses
// @access  Private/Admin
const getAllExpenses = asyncHandler(async (req, res) => {
  const { user, category, dateFrom, dateTo } = req.query;
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;

  const filter = {};
  if (user) {
    // `user` is a name/email search from the admin UI, not a raw id -
    // resolve it to the matching user ids first. No matches -> empty result
    // set rather than an error.
    const matchingUsers = await User.find({
      $or: [{ name: { $regex: user, $options: 'i' } }, { email: { $regex: user, $options: 'i' } }],
    }).select('_id');
    filter.user = { $in: matchingUsers.map((u) => u._id) };
  }
  if (category) filter.category = category;
  if (dateFrom || dateTo) {
    filter.date = {};
    if (dateFrom) filter.date.$gte = new Date(dateFrom);
    if (dateTo) filter.date.$lte = new Date(dateTo);
  }

  const totalCount = await Expense.countDocuments(filter);
  const totalPages = Math.max(Math.ceil(totalCount / limit), 1);

  const data = await Expense.find(filter)
    .populate('user', 'name email')
    .populate('category', 'name icon color')
    .populate('paymentMethod', 'name icon color')
    .sort({ date: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  res.status(200).json({ data, page, totalPages, totalCount });
});

// @desc    List global categories
// @route   GET /api/admin/categories
// @access  Private/Admin
const getGlobalCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find({ createdBy: null }).sort({ name: 1 });
  res.status(200).json({ data: categories });
});

// @desc    Create a global category
// @route   POST /api/admin/categories
// @access  Private/Admin
const createGlobalCategory = asyncHandler(async (req, res) => {
  const { name, icon, color } = req.body;

  const category = await Category.create({
    name,
    icon,
    color,
    isDefault: true,
    createdBy: null,
  });

  res.status(201).json({ data: category });
});

// @desc    Update a global category
// @route   PUT /api/admin/categories/:id
// @access  Private/Admin
const updateGlobalCategory = asyncHandler(async (req, res) => {
  const category = await Category.findOne({ _id: req.params.id, createdBy: null });
  if (!category) {
    res.status(404).json({ message: 'Global category not found' });
    return;
  }

  const { name, icon, color } = req.body;
  if (name !== undefined) category.name = name;
  if (icon !== undefined) category.icon = icon;
  if (color !== undefined) category.color = color;

  await category.save();

  res.status(200).json({ data: category });
});

// @desc    Delete a global category
// @route   DELETE /api/admin/categories/:id
// @access  Private/Admin
const deleteGlobalCategory = asyncHandler(async (req, res) => {
  const category = await Category.findOne({ _id: req.params.id, createdBy: null });
  if (!category) {
    res.status(404).json({ message: 'Global category not found' });
    return;
  }

  await category.deleteOne();

  res.status(200).json({ message: 'Global category deleted successfully' });
});

// @desc    List global payment methods
// @route   GET /api/admin/payment-methods
// @access  Private/Admin
const getGlobalPaymentMethods = asyncHandler(async (req, res) => {
  const paymentMethods = await PaymentMethod.find({ createdBy: null }).sort({ name: 1 });
  res.status(200).json({ data: paymentMethods });
});

// @desc    Create a global payment method
// @route   POST /api/admin/payment-methods
// @access  Private/Admin
const createGlobalPaymentMethod = asyncHandler(async (req, res) => {
  const { name, icon, color } = req.body;

  const paymentMethod = await PaymentMethod.create({
    name,
    icon,
    color,
    isDefault: true,
    createdBy: null,
  });

  res.status(201).json({ data: paymentMethod });
});

// @desc    Update a global payment method
// @route   PUT /api/admin/payment-methods/:id
// @access  Private/Admin
const updateGlobalPaymentMethod = asyncHandler(async (req, res) => {
  const paymentMethod = await PaymentMethod.findOne({ _id: req.params.id, createdBy: null });
  if (!paymentMethod) {
    res.status(404).json({ message: 'Global payment method not found' });
    return;
  }

  const { name, icon, color } = req.body;
  if (name !== undefined) paymentMethod.name = name;
  if (icon !== undefined) paymentMethod.icon = icon;
  if (color !== undefined) paymentMethod.color = color;

  await paymentMethod.save();

  res.status(200).json({ data: paymentMethod });
});

// @desc    Delete a global payment method
// @route   DELETE /api/admin/payment-methods/:id
// @access  Private/Admin
const deleteGlobalPaymentMethod = asyncHandler(async (req, res) => {
  const paymentMethod = await PaymentMethod.findOne({ _id: req.params.id, createdBy: null });
  if (!paymentMethod) {
    res.status(404).json({ message: 'Global payment method not found' });
    return;
  }

  await paymentMethod.deleteOne();

  res.status(200).json({ message: 'Global payment method deleted successfully' });
});

// @desc    List global interest-rate presets
// @route   GET /api/admin/interest-presets
// @access  Private/Admin
const getGlobalInterestPresets = asyncHandler(async (req, res) => {
  const presets = await InterestPreset.find({ createdBy: null }).sort({ interestType: 1, rate: 1 });
  res.status(200).json({ data: presets });
});

// @desc    Create a global interest-rate preset
// @route   POST /api/admin/interest-presets
// @access  Private/Admin
const createGlobalInterestPreset = asyncHandler(async (req, res) => {
  const { name, interestType, rate } = req.body;

  const preset = await InterestPreset.create({
    name,
    interestType,
    rate: rate ?? 0,
    isDefault: true,
    createdBy: null,
  });

  res.status(201).json({ data: preset });
});

// @desc    Update a global interest-rate preset
// @route   PUT /api/admin/interest-presets/:id
// @access  Private/Admin
const updateGlobalInterestPreset = asyncHandler(async (req, res) => {
  const preset = await InterestPreset.findOne({ _id: req.params.id, createdBy: null });
  if (!preset) {
    res.status(404).json({ message: 'Global interest preset not found' });
    return;
  }

  const { name, interestType, rate } = req.body;
  if (name !== undefined) preset.name = name;
  if (interestType !== undefined) preset.interestType = interestType;
  if (rate !== undefined) preset.rate = rate;

  await preset.save();

  res.status(200).json({ data: preset });
});

// @desc    Delete a global interest-rate preset
// @route   DELETE /api/admin/interest-presets/:id
// @access  Private/Admin
const deleteGlobalInterestPreset = asyncHandler(async (req, res) => {
  const preset = await InterestPreset.findOne({ _id: req.params.id, createdBy: null });
  if (!preset) {
    res.status(404).json({ message: 'Global interest preset not found' });
    return;
  }

  await preset.deleteOne();

  res.status(200).json({ message: 'Global interest preset deleted successfully' });
});

module.exports = {
  getUsers,
  updateUser,
  deleteUser,
  getStats,
  getAllExpenses,
  getGlobalCategories,
  createGlobalCategory,
  updateGlobalCategory,
  deleteGlobalCategory,
  getGlobalPaymentMethods,
  createGlobalPaymentMethod,
  updateGlobalPaymentMethod,
  deleteGlobalPaymentMethod,
  getGlobalInterestPresets,
  createGlobalInterestPreset,
  updateGlobalInterestPreset,
  deleteGlobalInterestPreset,
};
