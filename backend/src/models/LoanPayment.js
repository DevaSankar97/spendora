const mongoose = require('mongoose');

// A single repayment received against a Loan. For 'interest_only' plan
// loans this is either an interest payment or a principal repayment; for
// 'installments' plan loans it's an installment payment or a late-fee
// payment. Kept as its own collection (rather than an embedded array) so
// it can be queried/paginated independently as a loan's history grows.
const loanPaymentSchema = new mongoose.Schema({
  loan: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Loan',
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
  type: {
    type: String,
    enum: ['interest', 'principal', 'installment', 'late_fee'],
    required: [true, 'Payment type is required'],
  },
  notes: {
    type: String,
    default: '',
    trim: true,
  },
});

loanPaymentSchema.index({ loan: 1, date: -1 });

module.exports = mongoose.model('LoanPayment', loanPaymentSchema);
