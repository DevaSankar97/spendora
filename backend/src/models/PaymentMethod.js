const mongoose = require('mongoose');

const paymentMethodSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Payment method name is required'],
    trim: true,
  },
  icon: {
    type: String,
    default: '',
  },
  color: {
    type: String,
    default: '',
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

// Prevent duplicate payment method names per-user (createdBy null = global).
paymentMethodSchema.index({ name: 1, createdBy: 1 }, { unique: true });

module.exports = mongoose.model('PaymentMethod', paymentMethodSchema);
