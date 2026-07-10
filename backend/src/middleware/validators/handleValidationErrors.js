const { validationResult } = require('express-validator');

/**
 * Centralized validation error handler for express-validator chains.
 * Place this after the validation chain array in a route definition.
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({
      message: 'Validation failed',
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
    return;
  }
  next();
};

module.exports = handleValidationErrors;
