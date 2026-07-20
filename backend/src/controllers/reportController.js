const mongoose = require('mongoose');
const Expense = require('../models/Expense');
const Budget = require('../models/Budget');
const asyncHandler = require('../utils/asyncHandler');

const monthRange = (year, month) => {
  // month is 1-indexed here
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 1, 0, 0, 0));
  return { start, end };
};

const currentMonthString = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

// @desc    Monthly summary: total spent, category breakdown, prev month comparison
// @route   GET /api/reports/summary?month=&year=
// @access  Private
const getSummary = asyncHandler(async (req, res) => {
  const now = new Date();
  const year = parseInt(req.query.year, 10) || now.getFullYear();
  const month = parseInt(req.query.month, 10) || now.getMonth() + 1;

  const { start, end } = monthRange(year, month);

  // previous month
  let prevMonth = month - 1;
  let prevYear = year;
  if (prevMonth < 1) {
    prevMonth = 12;
    prevYear -= 1;
  }
  const { start: prevStart, end: prevEnd } = monthRange(prevYear, prevMonth);

  const userId = new mongoose.Types.ObjectId(req.user.id);

  const [totalAgg, categoryAgg, prevTotalAgg] = await Promise.all([
    Expense.aggregate([
      { $match: { user: userId, date: { $gte: start, $lt: end } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Expense.aggregate([
      { $match: { user: userId, date: { $gte: start, $lt: end } } },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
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
      { $sort: { amount: -1 } },
    ]),
    Expense.aggregate([
      { $match: { user: userId, date: { $gte: prevStart, $lt: prevEnd } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
  ]);

  const totalSpent = totalAgg.length > 0 ? totalAgg[0].total : 0;
  const prevMonthTotal = prevTotalAgg.length > 0 ? prevTotalAgg[0].total : 0;

  let percentChange = null;
  if (prevMonthTotal > 0) {
    percentChange = Math.round(((totalSpent - prevMonthTotal) / prevMonthTotal) * 10000) / 100;
  } else if (totalSpent > 0) {
    percentChange = 100;
  } else {
    percentChange = 0;
  }

  res.status(200).json({
    data: {
      month,
      year,
      total: totalSpent,
      breakdown: categoryAgg,
      prevMonthTotal,
      percentChange,
    },
  });
});

// @desc    Dashboard summary: this-month total, budget remaining, top category,
//          recent transactions, category breakdown, 6-month trend, budget progress
// @route   GET /api/reports/dashboard
// @access  Private
const getDashboardSummary = asyncHandler(async (req, res) => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 1-indexed
  const { start, end } = monthRange(year, month);
  const userId = new mongoose.Types.ObjectId(req.user.id);

  const [totalAgg, categoryAgg, recentTransactions, budgets] = await Promise.all([
    Expense.aggregate([
      { $match: { user: userId, date: { $gte: start, $lt: end } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Expense.aggregate([
      { $match: { user: userId, date: { $gte: start, $lt: end } } },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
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
      { $sort: { amount: -1 } },
    ]),
    Expense.find({ user: req.user.id }).populate('category', 'name').sort({ date: -1 }).limit(8),
    Budget.find({ user: req.user.id, month: currentMonthString() }).populate('category', 'name'),
  ]);

  const totalSpentThisMonth = totalAgg.length > 0 ? totalAgg[0].total : 0;
  const topCategory = categoryAgg.length > 0 ? { name: categoryAgg[0].category, amount: categoryAgg[0].amount } : null;

  // 6-month trend, oldest to newest, ending with the current month.
  const monthAggs = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(year, month - 1 - i, 1));
    monthAggs.push({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 });
  }
  const trendResults = await Promise.all(
    monthAggs.map(({ year: y, month: m }) => {
      const { start: s, end: e } = monthRange(y, m);
      return Expense.aggregate([
        { $match: { user: userId, date: { $gte: s, $lt: e } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);
    })
  );
  const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthlyTrend = {
    labels: monthAggs.map(({ month: m }) => monthLabels[m - 1]),
    values: trendResults.map((agg) => (agg.length > 0 ? agg[0].total : 0)),
  };

  // Budget progress: compute spend per budget (category-specific, or overall
  // across all expenses this month if the budget has no category).
  const budgetProgress = await Promise.all(
    budgets.map(async (budget) => {
      const expenseFilter = { user: userId, date: { $gte: start, $lt: end } };
      if (budget.category) {
        expenseFilter.category = new mongoose.Types.ObjectId(budget.category._id || budget.category);
      }
      const agg = await Expense.aggregate([
        { $match: expenseFilter },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);
      const spent = agg.length > 0 ? agg[0].total : 0;
      return {
        category: budget.category?.name || 'Overall',
        spent,
        limit: budget.monthlyLimit,
      };
    })
  );

  const budgetRemaining = budgetProgress.reduce((sum, b) => sum + (b.limit - b.spent), 0);

  res.status(200).json({
    data: {
      totalSpentThisMonth,
      budgetRemaining,
      topCategory,
      recentTransactions: recentTransactions.map((exp) => ({
        id: exp._id,
        description: exp.description,
        category: exp.category?.name || 'Uncategorized',
        date: exp.date,
        amount: exp.amount,
      })),
      categoryBreakdown: categoryAgg,
      monthlyTrend,
      budgets: budgetProgress,
    },
  });
});

// @desc    Export expenses as CSV for a date range or a specific month/year
// @route   GET /api/reports/export/csv?dateFrom=&dateTo=  OR  ?month=&year=
// @access  Private
const exportCsv = asyncHandler(async (req, res) => {
  const { dateFrom, dateTo, month, year } = req.query;

  const filter = { user: req.user.id };
  if (dateFrom || dateTo) {
    filter.date = {};
    if (dateFrom) filter.date.$gte = new Date(dateFrom);
    if (dateTo) filter.date.$lte = new Date(dateTo);
  } else if (month && year) {
    const { start, end } = monthRange(parseInt(year, 10), parseInt(month, 10));
    filter.date = { $gte: start, $lt: end };
  }

  const expenses = await Expense.find(filter)
    .populate('category', 'name')
    .populate('paymentMethod', 'name')
    .sort({ date: -1 });

  const escapeCsv = (value) => {
    const str = value === undefined || value === null ? '' : String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const header = ['date', 'category', 'description', 'amount', 'paymentMethod', 'tags'];
  const rows = expenses.map((exp) => [
    exp.date ? exp.date.toISOString() : '',
    exp.category && exp.category.name ? exp.category.name : '',
    exp.description || '',
    exp.amount,
    exp.paymentMethod?.name || '',
    (exp.tags || []).join('|'),
  ]);

  const csvLines = [header.join(','), ...rows.map((row) => row.map(escapeCsv).join(','))];
  const csv = csvLines.join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="expenses.csv"');
  res.status(200).send(csv);
});

module.exports = { getSummary, getDashboardSummary, exportCsv };
