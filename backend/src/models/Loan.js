const mongoose = require('mongoose');

// Tracks a loan the logged-in user is personally involved in - either money
// they've LENT to someone (direction: 'given', an asset owed to them) or
// money they've BORROWED (direction: 'taken', e.g. a bank home loan or
// personal loan, a liability they owe). The math (interest/installment
// accrual, pending amounts) is identical either way - only the direction
// changes what the numbers mean, which is handled entirely in the
// frontend's labeling. Interest, when applicable, is calculated as simple
// interest on the original principal (see src/services/loanService.js for
// the exact formula and the reasoning behind that choice).
//
// NOTE: `borrowerName`/`borrowerContact` store the OTHER PARTY in the loan
// regardless of direction - the person/bank you lent to, or the
// person/bank you borrowed from. Kept as one field pair (rather than
// separate lenderName/borrowerName fields) so the rest of the schema,
// calculations, and payment history don't need to branch on direction at
// all - only display labels do.
const loanSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  direction: {
    type: String,
    enum: ['given', 'taken'],
    default: 'given',
  },
  borrowerName: {
    type: String,
    required: [true, 'Borrower name is required'],
    trim: true,
  },
  borrowerContact: {
    type: String,
    default: '',
    trim: true,
  },
  principalAmount: {
    type: Number,
    required: [true, 'Principal amount is required'],
    min: [0, 'Principal amount cannot be negative'],
  },
  interestType: {
    type: String,
    enum: ['percent_monthly', 'fixed_monthly', 'none'],
    default: 'percent_monthly',
  },
  // Meaning depends on interestType: a percentage-per-month rate (e.g. 2 for
  // 2%/month) when interestType is percent_monthly, or a flat currency
  // amount owed per month when interestType is fixed_monthly. Ignored when
  // interestType is 'none'.
  interestRate: {
    type: Number,
    default: 0,
    min: [0, 'Interest rate cannot be negative'],
  },
  dateGiven: {
    type: Date,
    required: [true, 'Date given is required'],
  },
  dueDate: {
    type: Date,
    default: null,
  },
  // Day of the month (1-31) interest is expected, e.g. 5 = "due on the 5th
  // of every month". Purely informational/for reminders - nothing is
  // auto-generated from it.
  interestDueDay: {
    type: Number,
    min: 1,
    max: 31,
    default: null,
  },
  // 'interest_only' (the original design): open-ended, no fixed end date,
  // simple interest on the principal via interestType/interestRate above.
  // 'installments': a fixed number of equal periodic payments (e.g. 10
  // weekly payments of a flat amount) - see the installment* fields below.
  // interestType/interestRate are ignored when this is 'installments'.
  repaymentPlan: {
    type: String,
    enum: ['interest_only', 'installments'],
    default: 'interest_only',
  },
  // Flat amount owed each period under an installment plan (e.g. 1250).
  installmentAmount: {
    type: Number,
    min: [0, 'Installment amount cannot be negative'],
    default: null,
  },
  installmentFrequency: {
    type: String,
    enum: ['weekly', 'monthly'],
    default: 'weekly',
  },
  // Total number of installments in the plan (e.g. 10).
  installmentCount: {
    type: Number,
    min: [1, 'Installment count must be at least 1'],
    default: null,
  },
  // Flat one-time penalty added for each distinct installment period that
  // passes its due date unpaid (does not compound the longer it stays
  // unpaid - see loanService.js for the exact rule).
  lateFeeAmount: {
    type: Number,
    min: [0, 'Late fee cannot be negative'],
    default: 0,
  },
  status: {
    type: String,
    enum: ['active', 'closed'],
    default: 'active',
  },
  // Internal bookkeeping for the email-reminder job (see
  // src/services/reminderService.js) - NOT settable via the create/update
  // API. Stores the due date (interest or installment, whichever applies)
  // that the last "due tomorrow" reminder email was about, so the exact
  // same due date never emails twice while the NEXT due date still will.
  lastReminderSentDate: {
    type: Date,
    default: null,
  },
  notes: {
    type: String,
    default: '',
    trim: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

loanSchema.index({ user: 1, direction: 1, status: 1 });

module.exports = mongoose.model('Loan', loanSchema);
