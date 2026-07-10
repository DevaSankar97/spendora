const mongoose = require('mongoose');

const budgetSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    default: null, // null = overall budget across all categories
  },
  monthlyLimit: {
    type: Number,
    required: [true, 'Monthly limit is required'],
    min: [0, 'Monthly limit cannot be negative'],
  },
  month: {
    type: String, // format YYYY-MM
    required: [true, 'Month is required'],
    match: [/^\d{4}-\d{2}$/, 'Month must be in YYYY-MM format'],
  },
  alertThresholdPercent: {
    type: Number,
    default: 80,
  },
  // Internal bookkeeping for the email-reminder job (see
  // src/services/reminderService.js) - NOT settable via the create/update
  // API. Records the month (YYYY-MM) this budget last sent a
  // threshold-crossed alert for, so it only emails once per month even
  // though the daily job checks every budget every day.
  lastAlertMonth: {
    type: String,
    default: null,
  },
});

budgetSchema.index({ user: 1, category: 1, month: 1 }, { unique: true });

module.exports = mongoose.model('Budget', budgetSchema);
