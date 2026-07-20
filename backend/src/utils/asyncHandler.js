/**
 * Wraps an async route/controller function so that any rejected promise
 * (or thrown error) is forwarded to Express's error-handling middleware
 * instead of requiring a try/catch block in every controller.
 *
 * @param {Function} fn - async (req, res, next) => {...}
 * @returns {Function} Express middleware
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
