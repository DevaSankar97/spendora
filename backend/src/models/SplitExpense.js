const mongoose = require('mongoose');

// A one-off shared expense YOU paid for, that other people owe you a share
// of back - a dinner bill split with friends, a group trip cost, etc.
// Deliberately distinct from Loan: a Loan is one lender/one borrower, but
// a single split expense can have SEVERAL people who each owe their own
// share, so participants are a subdocument array here.
//
// Like Loan's borrowerName, participants are free-text names/contacts, not
// linked accounts of other users - this ledger only exists from YOUR point
// of view, exactly the same design choice as Loans. This app only tracks
// the "I paid, others owe me" direction (not "someone else paid, I owe my
// share to them") to keep the model simple - see docs/RECOMMENDATIONS.md.
const participantSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Participant name is required'],
    trim: true,
  },
  contact: {
    type: String,
    default: '',
    trim: true,
  },
  // Resolved at creation time from totalAmount/splitType (see
  // splitExpenseController.resolveParticipantShares) and stored directly,
  // the same denormalization-over-reference choice made for InterestPreset
  // - so a later edit to totalAmount never silently reshuffles amounts
  // someone has already started paying against.
  shareAmount: {
    type: Number,
    required: [true, 'Share amount is required'],
    min: [0, 'Share amount cannot be negative'],
  },
});

const splitExpenseSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
  },
  totalAmount: {
    type: Number,
    required: [true, 'Total amount is required'],
    min: [0.01, 'Total amount must be greater than 0'],
  },
  date: {
    type: Date,
    default: Date.now,
  },
  // 'equal': totalAmount divided evenly across all participants (you're
  // assumed to have covered your own share too - you are never listed as
  // a participant in your own ledger, only the people who owe YOU are).
  // 'custom': each participant's shareAmount is entered explicitly and
  // must sum to totalAmount (validated at create/update time).
  splitType: {
    type: String,
    enum: ['equal', 'custom'],
    default: 'equal',
  },
  participants: {
    type: [participantSchema],
    default: [],
  },
  // Derived automatically (not settable directly by a plain status edit)
  // whenever a payment is recorded/deleted - see splitExpenseController -
  // but kept as a real field (rather than always computed) so it can be
  // filtered/listed on cheaply.
  status: {
    type: String,
    enum: ['open', 'settled'],
    default: 'open',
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

splitExpenseSchema.index({ user: 1, status: 1 });

module.exports = mongoose.model('SplitExpense', splitExpenseSchema);
