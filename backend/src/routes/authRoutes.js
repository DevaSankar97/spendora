const express = require('express');
const rateLimit = require('express-rate-limit');
const {
  register,
  login,
  getMe,
  updateProfile,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const {
  registerValidator,
  loginValidator,
  updateProfileValidator,
  verifyEmailValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
} = require('../middleware/validators/authValidators');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  // The test suite legitimately registers/logs in far more than 20 times
  // per run (many small, focused test files, each registering its own
  // users) - all within the same 15-minute window since tests run fast.
  // Keep the real production limit, just don't let it fail the test suite.
  max: process.env.NODE_ENV === 'test' ? 100000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later' },
});

router.post('/register', authLimiter, registerValidator, register);
router.post('/login', authLimiter, loginValidator, login);
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfileValidator, updateProfile);

router.get('/verify-email/:token', verifyEmailValidator, verifyEmail);
router.post('/resend-verification', protect, authLimiter, resendVerification);
router.post('/forgot-password', authLimiter, forgotPasswordValidator, forgotPassword);
router.post('/reset-password/:token', resetPasswordValidator, resetPassword);

module.exports = router;
