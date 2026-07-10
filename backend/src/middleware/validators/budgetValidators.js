const { body, query } = require('express-validator');
const handleValidationErrors = require('./handleValidationErrors');

const createBudgetValidator = [
  body('category').optional({ nullable: true }).isMongoId().withMessage('Invalid category id'),
  body('monthlyLimit')
    .exists()
    .withMessage('monthlyLimit is required')
    .bail()
    .isFloat({ min: 0 })
    .withMessage('monthlyLimit must be a non-negative number'),
  body('month')
    .matches(/^\d{4}-\d{2}$/)
    .withMessage('month must be in YYYY-MM format'),
  body('alertThresholdPercent')
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage('alertThresholdPercent must be between 0 and 100'),
  handleValidationErrors,
];

const updateBudgetValidator = [
  body('category').optional({ nullable: true }).isMongoId().withMessage('Invalid category id'),
  body('monthlyLimit').optional().isFloat({ min: 0 }).withMessage('monthlyLimit must be a non-negative number'),
  body('month').optional().matches(/^\d{4}-\d{2}$/).withMessage('month must be in YYYY-MM format'),
  body('alertThresholdPercent')
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage('alertThresholdPercent must be between 0 and 100'),
  handleValidationErrors,
];

const budgetStatusValidator = [
  query('month').optional().matches(/^\d{4}-\d{2}$/).withMessage('month must be in YYYY-MM format'),
  handleValidationErrors,
];

module.exports = { createBudgetValidator, updateBudgetValidator, budgetStatusValidator };
