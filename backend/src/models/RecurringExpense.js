const mongoose = require('mongoose');

const recurringExpenseSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [0, 'Amount cannot be negative'],
  },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
  },
  paymentMethod: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PaymentMethod',
  },
  description: {
    type: String,
    default: '',
    trim: true,
  },
  frequency: {
    type: String,
    enum: ['daily', 'weekly', 'monthly', 'yearly'],
    required: [true, 'Frequency is required'],
  },
  startDate: {
    type: Date,
    required: [true, 'Start date is required'],
  },
  nextRunDate: {
    type: Date,
    required: [true, 'Next run date is required'],
  },
  lastGeneratedDate: {
    type: Date,
    default: null,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
});

module.exports = mongoose.model('RecurringExpense', recurringExpenseSchema);
