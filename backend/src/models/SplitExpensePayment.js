const mongoose = require('mongoose');

// A payment received from one participant toward their share of a split
// expense. Kept as its own collection (like LoanPayment) rather than
// embedded in SplitExpense, so a participant's settlement history can be
// listed/undone independently as it grows.
const splitExpensePaymentSchema = new mongoose.Schema({
  splitExpense: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SplitExpense',
    required: true,
  },
  // References a specific participant subdocument's _id within the parent
  // SplitExpense.participants array (not a separate collection, since
  // participants only ever belong to one split expense).
  participantId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  date: {
    type: Date,
    default: Date.now,
  },
  amount: {
    type: Number,
    required: [true, 'Payment amount is required'],
    min: [0.01, 'Payment amount must be greater than 0'],
  },
  notes: {
    type: String,
    default: '',
    trim: true,
  },
});

splitExpensePaymentSchema.index({ splitExpense: 1, date: -1 });

module.exports = mongoose.model('SplitExpensePayment', splitExpensePaymentSchema);
