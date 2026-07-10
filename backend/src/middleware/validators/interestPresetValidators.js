const { body } = require('express-validator');
const handleValidationErrors = require('./handleValidationErrors');

const INTEREST_TYPES = ['percent_monthly', 'fixed_monthly', 'none'];

const createInterestPresetValidator = [
  body('name').trim().notEmpty().withMessage('Preset name is required'),
  body('interestType')
    .isIn(INTEREST_TYPES)
    .withMessage(`interestType must be one of ${INTEREST_TYPES.join(', ')}`),
  body('rate').optional().isFloat({ min: 0 }).withMessage('Rate cannot be negative'),
  handleValidationErrors,
];

const updateInterestPresetValidator = [
  body('name').optional().trim().notEmpty().withMessage('Preset name cannot be empty'),
  body('interestType')
    .optional()
    .isIn(INTEREST_TYPES)
    .withMessage(`interestType must be one of ${INTEREST_TYPES.join(', ')}`),
  body('rate').optional().isFloat({ min: 0 }).withMessage('Rate cannot be negative'),
  handleValidationErrors,
];

module.exports = { createInterestPresetValidator, updateInterestPresetValidator };
