const mongoose = require('mongoose');

// An admin/user-manageable "preset" for how a loan's interest works, e.g.
// "1% per month" or "Flat ₹50/month" - mirrors the Category/PaymentMethod
// pattern (createdBy: null = global/admin-owned, otherwise personal).
//
// IMPORTANT: this is a picker convenience only. When a preset is applied to
// a loan, its interestType/rate are copied onto the Loan document itself
// (see LoanForm.jsx and loanController.js) - the Loan never stores a
// reference to the preset. That is a deliberate deviation from how
// Category/PaymentMethod work: if this preset is later edited or deleted,
// existing loans that used it must NOT change retroactively, since the
// borrower agreement was struck at a point in time.
const interestPresetSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Preset name is required'],
    trim: true,
  },
  interestType: {
    type: String,
    enum: ['percent_monthly', 'fixed_monthly', 'none'],
    required: [true, 'interestType is required'],
  },
  // Meaning depends on interestType, same convention as Loan.interestRate:
  // a %/month rate, a flat currency amount/month, or ignored when 'none'.
  rate: {
    type: Number,
    default: 0,
    min: [0, 'Rate cannot be negative'],
  },
  isDefault: {
    type: Boolean,
    default: false,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
});

// Prevent duplicate preset names per-user (createdBy null = global).
interestPresetSchema.index({ name: 1, createdBy: 1 }, { unique: true });

module.exports = mongoose.model('InterestPreset', interestPresetSchema);
