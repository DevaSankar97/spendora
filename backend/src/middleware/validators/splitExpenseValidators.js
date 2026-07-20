const { body } = require('express-validator');
const handleValidationErrors = require('./handleValidationErrors');

const SPLIT_TYPES = ['equal', 'custom'];
const SPLIT_STATUSES = ['open', 'settled'];

const participantValidation = [
  body('participants.*.name').trim().notEmpty().withMessage('Each participant needs a name'),
  body('participants.*.contact').optional().trim(),
  body('participants.*.shareAmount')
    .if(body('splitType').equals('custom'))
    .isFloat({ min: 0 })
    .withMessage('Each participant share must be a non-negative number'),
];

const createSplitExpenseValidator = [
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('totalAmount').isFloat({ min: 0.01 }).withMessage('Total amount must be greater than 0'),
  body('date').optional().isISO8601().withMessage('date must be a valid date'),
  body('splitType').optional().isIn(SPLIT_TYPES).withMessage(`splitType must be one of ${SPLIT_TYPES.join(', ')}`),
  body('participants').isArray({ min: 1 }).withMessage('At least one participant is required'),
  ...participantValidation,
  body('notes').optional().trim(),
  handleValidationErrors,
];

const updateSplitExpenseValidator = [
  body('description').optional().trim().notEmpty().withMessage('Description cannot be empty'),
  body('totalAmount').optional().isFloat({ min: 0.01 }).withMessage('Total amount must be greater than 0'),
  body('date').optional().isISO8601().withMessage('date must be a valid date'),
  body('splitType').optional().isIn(SPLIT_TYPES).withMessage(`splitType must be one of ${SPLIT_TYPES.join(', ')}`),
  body('participants').optional().isArray({ min: 1 }).withMessage('At least one participant is required'),
  ...participantValidation,
  body('status').optional().isIn(SPLIT_STATUSES).withMessage(`status must be one of ${SPLIT_STATUSES.join(', ')}`),
  body('notes').optional().trim(),
  handleValidationErrors,
];

const createSplitExpensePaymentValidator = [
  body('participantId').notEmpty().withMessage('participantId is required'),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be greater than 0'),
  body('date').optional().isISO8601().withMessage('date must be a valid date'),
  body('notes').optional().trim(),
  handleValidationErrors,
];

module.exports = {
  createSplitExpenseValidator,
  updateSplitExpenseValidator,
  createSplitExpensePaymentValidator,
};
