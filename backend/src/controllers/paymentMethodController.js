const PaymentMethod = require('../models/PaymentMethod');
const asyncHandler = require('../utils/asyncHandler');

const isGlobalPaymentMethod = (paymentMethod) =>
  paymentMethod.isDefault === true || paymentMethod.createdBy === null;

// @desc    Get global + own personal payment methods
// @route   GET /api/payment-methods
// @access  Private
const getPaymentMethods = asyncHandler(async (req, res) => {
  const paymentMethods = await PaymentMethod.find({
    $or: [{ createdBy: null }, { createdBy: req.user.id }],
  }).sort({ isDefault: -1, name: 1 });

  res.status(200).json({ data: paymentMethods });
});

// @desc    Create a personal payment method
// @route   POST /api/payment-methods
// @access  Private
const createPaymentMethod = asyncHandler(async (req, res) => {
  const { name, icon, color } = req.body;

  const paymentMethod = await PaymentMethod.create({
    name,
    icon,
    color,
    isDefault: false,
    createdBy: req.user.id,
  });

  res.status(201).json({ data: paymentMethod });
});

// @desc    Update a payment method (own personal, or global if admin)
// @route   PUT /api/payment-methods/:id
// @access  Private
const updatePaymentMethod = asyncHandler(async (req, res) => {
  const paymentMethod = await PaymentMethod.findById(req.params.id);

  if (!paymentMethod) {
    res.status(404).json({ message: 'Payment method not found' });
    return;
  }

  if (isGlobalPaymentMethod(paymentMethod)) {
    if (req.user.role !== 'admin') {
      res.status(403).json({ message: 'Only admins can edit global payment methods' });
      return;
    }
  } else if (
    paymentMethod.createdBy.toString() !== req.user.id.toString() &&
    req.user.role !== 'admin'
  ) {
    res.status(403).json({ message: 'Not authorized to edit this payment method' });
    return;
  }

  const { name, icon, color } = req.body;
  if (name !== undefined) paymentMethod.name = name;
  if (icon !== undefined) paymentMethod.icon = icon;
  if (color !== undefined) paymentMethod.color = color;

  await paymentMethod.save();

  res.status(200).json({ data: paymentMethod });
});

// @desc    Delete a payment method (own personal, or global if admin)
// @route   DELETE /api/payment-methods/:id
// @access  Private
const deletePaymentMethod = asyncHandler(async (req, res) => {
  const paymentMethod = await PaymentMethod.findById(req.params.id);

  if (!paymentMethod) {
    res.status(404).json({ message: 'Payment method not found' });
    return;
  }

  if (isGlobalPaymentMethod(paymentMethod)) {
    if (req.user.role !== 'admin') {
      res.status(403).json({ message: 'Only admins can delete global payment methods' });
      return;
    }
  } else if (
    paymentMethod.createdBy.toString() !== req.user.id.toString() &&
    req.user.role !== 'admin'
  ) {
    res.status(403).json({ message: 'Not authorized to delete this payment method' });
    return;
  }

  await paymentMethod.deleteOne();

  res.status(200).json({ message: 'Payment method deleted successfully' });
});

module.exports = {
  getPaymentMethods,
  createPaymentMethod,
  updatePaymentMethod,
  deletePaymentMethod,
};
