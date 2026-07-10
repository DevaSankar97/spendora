const { body } = require('express-validator');
const handleValidationErrors = require('./handleValidationErrors');

const createCategoryValidator = [
  body('name').trim().notEmpty().withMessage('Category name is required'),
  body('icon').optional().trim(),
  body('color').optional().trim(),
  handleValidationErrors,
];

const updateCategoryValidator = [
  body('name').optional().trim().notEmpty().withMessage('Category name cannot be empty'),
  body('icon').optional().trim(),
  body('color').optional().trim(),
  handleValidationErrors,
];

module.exports = { createCategoryValidator, updateCategoryValidator };
