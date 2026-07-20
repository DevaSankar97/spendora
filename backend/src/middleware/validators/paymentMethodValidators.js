const { body } = require('express-validator');
const handleValidationErrors = require('./handleValidationErrors');

const createPaymentMethodValidator = [
  body('name').trim().notEmpty().withMessage('Payment method name is required'),
  body('icon').optional().trim(),
  body('color').optional().trim(),
  handleValidationErrors,
];

const updatePaymentMethodValidator = [
  body('name').optional().trim().notEmpty().withMessage('Payment method name cannot be empty'),
  body('icon').optional().trim(),
  body('color').optional().trim(),
  handleValidationErrors,
];

module.exports = { createPaymentMethodValidator, updatePaymentMethodValidator };
