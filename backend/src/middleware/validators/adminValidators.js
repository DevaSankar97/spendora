const { query } = require('express-validator');
const handleValidationErrors = require('./handleValidationErrors');

// Guards GET /api/admin/users - search/pagination only, search is used purely
// as a $regex string so it must actually be a string (not an object/operator).
const listUsersValidator = [
  query('search').optional().isString().trim(),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1 }).withMessage('Limit must be a positive integer'),
  handleValidationErrors,
];

// Guards GET /api/admin/expenses - user/category are used directly as
// Mongoose filter values, so they MUST be validated as Mongo ObjectId
// strings to prevent NoSQL operator injection (e.g. ?user[$ne]=null).
const listAllExpensesValidator = [
  // `user` is a free-text search against name/email from the admin UI, not a
  // raw id - resolved to matching user ids in the controller. Must still be
  // validated as a plain string (not an object) to prevent operator injection.
  query('user').optional().isString().trim(),
  query('category').optional().isMongoId().withMessage('Invalid category id'),
  query('dateFrom').optional().isISO8601().withMessage('dateFrom must be a valid date'),
  query('dateTo').optional().isISO8601().withMessage('dateTo must be a valid date'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1 }).withMessage('Limit must be a positive integer'),
  handleValidationErrors,
];

module.exports = { listUsersValidator, listAllExpensesValidator };
