const jwt = require('jsonwebtoken');
const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/User');

/**
 * Verifies the Bearer JWT from the Authorization header, then fetches the
 * user fresh from the DB (minus password) and attaches it to req.user.
 */
const protect = asyncHandler(async (req, res, next) => {
  let token;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  }

  if (!token) {
    res.status(401).json({ message: 'Not authorized, no token provided' });
    return;
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    res.status(401).json({ message: 'Not authorized, invalid or expired token' });
    return;
  }

  const user = await User.findById(decoded.id).select('-password');
  if (!user) {
    res.status(401).json({ message: 'Not authorized, user not found' });
    return;
  }

  if (!user.isActive) {
    res.status(401).json({ message: 'Account is inactive' });
    return;
  }

  req.user = user;
  next();
});

/**
 * Must run after `protect`. Rejects the request unless req.user is an admin.
 */
const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ message: 'Access denied: admin privileges required' });
    return;
  }
  next();
};

module.exports = { protect, adminOnly };
