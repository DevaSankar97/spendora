const jwt = require('jsonwebtoken');

/**
 * Sign a JWT for a given user id (and optional role).
 * @param {string} id - Mongo ObjectId string of the user
 * @param {string} [role] - user role, embedded for convenience
 * @returns {string} signed JWT
 */
const generateToken = (id, role) => {
  const payload = { id };
  if (role) payload.role = role;

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

module.exports = generateToken;
