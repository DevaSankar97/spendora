const { body, query } = require('express-validator');
const handleValidationErrors = require('./handleValidationErrors');

const INTEREST_TYPES = ['percent_monthly', 'fixed_monthly', 'none'];
const REPAYMENT_PLANS = ['interest_only', 'installments'];
const INSTALLMENT_FREQUENCIES = ['weekly', 'monthly'];
const DIRECTIONS = ['given', 'taken'];

const createLoanValidator = [
  body('direction').optional().isIn(DIRECTIONS).withMessage(`direction must be one of ${DIRECTIONS.join(', ')}`),
  body('borrowerName').trim().notEmpty().withMessage('Borrower name is required'),
  body('borrowerContact').optional().trim(),
  body('principalAmount')
    .exists({ checkFalsy: false })
    .withMessage('Principal amount is required')
    .bail()
    .isFloat({ min: 0 })
    .withMessage('Principal amount must be a non-negative number'),
  body('repaymentPlan').optional().isIn(REPAYMENT_PLANS).withMessage(`repaymentPlan must be one of ${REPAYMENT_PLANS.join(', ')}`),
  body('interestType').optional().isIn(INTEREST_TYPES).withMessage(`interestType must be one of ${INTEREST_TYPES.join(', ')}`),
  body('interestRate').optional().isFloat({ min: 0 }).withMessage('Interest rate cannot be negative'),
  body('installmentAmount').optional().isFloat({ min: 0 }).withMessage('Installment amount cannot be negative'),
  body('installmentFrequency')
    .optional()
    .isIn(INSTALLMENT_FREQUENCIES)
    .withMessage(`installmentFrequency must be one of ${INSTALLMENT_FREQUENCIES.join(', ')}`),
  body('installmentCount').optional().isInt({ min: 1 }).withMessage('installmentCount must be at least 1'),
  body('lateFeeAmount').optional().isFloat({ min: 0 }).withMessage('Late fee cannot be negative'),
  body('dateGiven').isISO8601().withMessage('dateGiven must be a valid date'),
  body('dueDate').optional({ nullable: true }).isISO8601().withMessage('dueDate must be a valid date'),
  body('interestDueDay')
    .optional({ nullable: true })
    .isInt({ min: 1, max: 31 })
    .withMessage('interestDueDay must be between 1 and 31'),
  body('notes').optional().trim(),
  handleValidationErrors,
];

const updateLoanValidator = [
  body('direction').optional().isIn(DIRECTIONS).withMessage(`direction must be one of ${DIRECTIONS.join(', ')}`),
  body('borrowerName').optional().trim().notEmpty().withMessage('Borrower name cannot be empty'),
  body('borrowerContact').optional().trim(),
  body('principalAmount').optional().isFloat({ min: 0 }).withMessage('Principal amount must be a non-negative number'),
  body('repaymentPlan').optional().isIn(REPAYMENT_PLANS).withMessage(`repaymentPlan must be one of ${REPAYMENT_PLANS.join(', ')}`),
  body('interestType').optional().isIn(INTEREST_TYPES).withMessage(`interestType must be one of ${INTEREST_TYPES.join(', ')}`),
  body('interestRate').optional().isFloat({ min: 0 }).withMessage('Interest rate cannot be negative'),
  body('installmentAmount').optional().isFloat({ min: 0 }).withMessage('Installment amount cannot be negative'),
  body('installmentFrequency')
    .optional()
    .isIn(INSTALLMENT_FREQUENCIES)
    .withMessage(`installmentFrequency must be one of ${INSTALLMENT_FREQUENCIES.join(', ')}`),
  body('installmentCount').optional().isInt({ min: 1 }).withMessage('installmentCount must be at least 1'),
  body('lateFeeAmount').optional().isFloat({ min: 0 }).withMessage('Late fee cannot be negative'),
  body('dateGiven').optional().isISO8601().withMessage('dateGiven must be a valid date'),
  body('dueDate').optional({ nullable: true }).isISO8601().withMessage('dueDate must be a valid date'),
  body('interestDueDay')
    .optional({ nullable: true })
    .isInt({ min: 1, max: 31 })
    .withMessage('interestDueDay must be between 1 and 31'),
  body('status').optional().isIn(['active', 'closed']).withMessage('status must be either "active" or "closed"'),
  body('notes').optional().trim(),
  handleValidationErrors,
];

const listLoansValidator = [
  query('status').optional().isIn(['active', 'closed']).withMessage('status must be either "active" or "closed"'),
  query('search').optional().isString().trim(),
  query('direction').optional().isIn(DIRECTIONS).withMessage(`direction must be one of ${DIRECTIONS.join(', ')}`),
  handleValidationErrors,
];

const createLoanPaymentValidator = [
  body('amount')
    .exists({ checkFalsy: false })
    .withMessage('Amount is required')
    .bail()
    .isFloat({ min: 0.01 })
    .withMessage('Amount must be greater than 0'),
  body('type')
    .isIn(['interest', 'principal', 'installment', 'late_fee'])
    .withMessage('type must be one of "interest", "principal", "installment", "late_fee"'),
  body('date').optional().isISO8601().withMessage('date must be a valid date'),
  body('notes').optional().trim(),
  handleValidationErrors,
];

module.exports = {
  createLoanValidator,
  updateLoanValidator,
  listLoansValidator,
  createLoanPaymentValidator,
};
