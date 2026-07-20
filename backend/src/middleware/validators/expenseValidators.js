const { body, query } = require('express-validator');
const handleValidationErrors = require('./handleValidationErrors');

const createExpenseValidator = [
  body('amount')
    .exists({ checkFalsy: false })
    .withMessage('Amount is required')
    .bail()
    .isFloat({ min: 0 })
    .withMessage('Amount must be a non-negative number'),
  body('category').optional({ nullable: true }).isMongoId().withMessage('Invalid category id'),
  body('description').optional().trim(),
  body('date').optional().isISO8601().withMessage('Date must be a valid date'),
  body('paymentMethod')
    .optional({ nullable: true })
    .isMongoId()
    .withMessage('Invalid payment method'),
  body('tags').optional(),
  handleValidationErrors,
];

const updateExpenseValidator = [
  body('amount').optional().isFloat({ min: 0 }).withMessage('Amount must be a non-negative number'),
  body('category').optional({ nullable: true }).isMongoId().withMessage('Invalid category id'),
  body('description').optional().trim(),
  body('date').optional().isISO8601().withMessage('Date must be a valid date'),
  body('paymentMethod')
    .optional({ nullable: true })
    .isMongoId()
    .withMessage('Invalid payment method'),
  body('tags').optional(),
  handleValidationErrors,
];

const listExpenseValidator = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1 }).withMessage('Limit must be a positive integer'),
  query('category').optional().isMongoId().withMessage('Invalid category id'),
  query('dateFrom').optional().isISO8601().withMessage('dateFrom must be a valid date'),
  query('dateTo').optional().isISO8601().withMessage('dateTo must be a valid date'),
  handleValidationErrors,
];

module.exports = { createExpenseValidator, updateExpenseValidator, listExpenseValidator };
