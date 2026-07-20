const { body } = require('express-validator');
const handleValidationErrors = require('./handleValidationErrors');

const createRecurringValidator = [
  body('amount')
    .exists()
    .withMessage('Amount is required')
    .bail()
    .isFloat({ min: 0 })
    .withMessage('Amount must be a non-negative number'),
  body('category').optional({ nullable: true }).isMongoId().withMessage('Invalid category id'),
  body('paymentMethod')
    .optional({ nullable: true })
    .isMongoId()
    .withMessage('Invalid payment method'),
  body('description').optional().trim(),
  body('frequency')
    .isIn(['daily', 'weekly', 'monthly', 'yearly'])
    .withMessage('frequency must be one of daily, weekly, monthly, yearly'),
  body('startDate').isISO8601().withMessage('startDate must be a valid date'),
  handleValidationErrors,
];

const updateRecurringValidator = [
  body('amount').optional().isFloat({ min: 0 }).withMessage('Amount must be a non-negative number'),
  body('category').optional({ nullable: true }).isMongoId().withMessage('Invalid category id'),
  body('paymentMethod')
    .optional({ nullable: true })
    .isMongoId()
    .withMessage('Invalid payment method'),
  body('description').optional().trim(),
  body('frequency')
    .optional()
    .isIn(['daily', 'weekly', 'monthly', 'yearly'])
    .withMessage('frequency must be one of daily, weekly, monthly, yearly'),
  body('startDate').optional().isISO8601().withMessage('startDate must be a valid date'),
  body('nextRunDate').optional().isISO8601().withMessage('nextRunDate must be a valid date'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
  handleValidationErrors,
];

module.exports = { createRecurringValidator, updateRecurringValidator };
