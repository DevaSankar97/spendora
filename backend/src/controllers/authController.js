const crypto = require('crypto');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const asyncHandler = require('../utils/asyncHandler');
const sendEmail = require('../utils/sendEmail');
const { generateVerificationToken, getClientOrigin } = require('../utils/generateVerificationToken');

const EMAIL_VERIFICATION_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24h
const PASSWORD_RESET_EXPIRY_MS = 60 * 60 * 1000; // 1h

/**
 * Generates a verification token for the given user, persists its hash +
 * expiry, and sends (or logs, in dev) the verification email. Returns the
 * raw token so callers can optionally surface it in dev/test responses.
 */
const issueEmailVerification = async (user) => {
  const { rawToken, tokenHash } = generateVerificationToken();

  user.emailVerificationTokenHash = tokenHash;
  user.emailVerificationExpires = new Date(Date.now() + EMAIL_VERIFICATION_EXPIRY_MS);
  await user.save();

  const verifyUrl = `${getClientOrigin()}/verify-email/${rawToken}`;

  try {
    await sendEmail({
      to: user.email,
      subject: 'Verify your email address',
      text: `Welcome to Expense Tracker! Please verify your email by visiting: ${verifyUrl}`,
      html: `<p>Welcome to Expense Tracker!</p><p>Please verify your email by clicking the link below:</p><p><a href="${verifyUrl}">${verifyUrl}</a></p>`,
    });
  } catch (err) {
    // Registration/resend must still succeed even if the email fails to send.
    console.error('Failed to send verification email:', err);
  }

  return rawToken;
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    res.status(400).json({ message: 'Email is already registered' });
    return;
  }

  const user = await User.create({ name, email, password });

  const rawToken = await issueEmailVerification(user);

  res.status(201).json({
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      isEmailVerified: user.isEmailVerified,
      currency: user.currency,
    },
    token: generateToken(user._id, user.role),
    // DEV/TEST CONVENIENCE ONLY - never expose in production
    ...(process.env.NODE_ENV !== 'production' && { devVerificationToken: rawToken }),
  });
});

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
// @access  Public
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user) {
    res.status(401).json({ message: 'Invalid email or password' });
    return;
  }

  const isMatch = await user.matchPassword(password);
  if (!isMatch) {
    res.status(401).json({ message: 'Invalid email or password' });
    return;
  }

  if (!user.isActive) {
    res.status(401).json({ message: 'Account is inactive. Please contact an administrator.' });
    return;
  }

  res.status(200).json({
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      isEmailVerified: user.isEmailVerified,
      currency: user.currency,
    },
    token: generateToken(user._id, user.role),
  });
});

// @desc    Get current user's profile
// @route   GET /api/auth/me
// @access  Private
const getMe = asyncHandler(async (req, res) => {
  // req.user comes from the `protect` middleware via .select('-password');
  // isEmailVerified is not select:false, so it's already included.
  res.status(200).json({ user: req.user });
});

// @desc    Update own profile (name/email/password)
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id).select('+password');
  if (!user) {
    res.status(404).json({ message: 'User not found' });
    return;
  }

  const { name, email, password, newPassword, currentPassword, currency } = req.body;

  if (email && email.toLowerCase() !== user.email) {
    const emailTaken = await User.findOne({ email: email.toLowerCase() });
    if (emailTaken) {
      res.status(400).json({ message: 'Email is already in use' });
      return;
    }
    user.email = email.toLowerCase();
  }

  if (name) user.name = name;

  // Accept either `newPassword` (paired with required `currentPassword`
  // verification) or the legacy `password` field for backward compatibility.
  // Changing the password always requires re-proving the current one - a
  // profile update (name/email/currency) must never silently change it.
  const requestedPassword = newPassword || password;
  if (requestedPassword) {
    if (!currentPassword) {
      res.status(400).json({ message: 'Current password is required to set a new password' });
      return;
    }
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      res.status(400).json({ message: 'Current password is incorrect' });
      return;
    }
    user.password = requestedPassword; // pre-save hook re-hashes
  }

  if (currency !== undefined) user.currency = currency;

  await user.save();

  res.status(200).json({
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      isEmailVerified: user.isEmailVerified,
      currency: user.currency,
    },
  });
});

// @desc    Verify a user's email address via the token emailed to them
// @route   GET /api/auth/verify-email/:token
// @access  Public
const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    emailVerificationTokenHash: tokenHash,
    emailVerificationExpires: { $gt: new Date() },
  }).select('+emailVerificationTokenHash +emailVerificationExpires');

  if (!user) {
    res.status(400).json({ message: 'Invalid or expired verification token' });
    return;
  }

  user.isEmailVerified = true;
  user.emailVerificationTokenHash = undefined;
  user.emailVerificationExpires = undefined;
  await user.save();

  res.status(200).json({ message: 'Email verified successfully' });
});

// @desc    Resend the email verification link to the logged-in user
// @route   POST /api/auth/resend-verification
// @access  Private
const resendVerification = asyncHandler(async (req, res) => {
  if (req.user.isEmailVerified) {
    res.status(200).json({ message: 'Email is already verified' });
    return;
  }

  // req.user (from `protect`) doesn't have the token fields selected.
  const user = await User.findById(req.user.id);
  if (!user) {
    res.status(404).json({ message: 'User not found' });
    return;
  }

  const rawToken = await issueEmailVerification(user);

  res.status(200).json({
    message: 'Verification email sent',
    // DEV/TEST CONVENIENCE ONLY - never expose in production
    ...(process.env.NODE_ENV !== 'production' && { devVerificationToken: rawToken }),
  });
});

// @desc    Request a password reset link
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  // Always the same generic response, regardless of whether the account
  // exists - never leak account existence.
  const genericResponse = {
    message: 'If an account with that email exists, a password reset link has been sent.',
  };

  const user = await User.findOne({ email: (email || '').toLowerCase() });
  if (!user) {
    res.status(200).json(genericResponse);
    return;
  }

  const { rawToken, tokenHash } = generateVerificationToken();
  user.passwordResetTokenHash = tokenHash;
  user.passwordResetExpires = new Date(Date.now() + PASSWORD_RESET_EXPIRY_MS);
  await user.save();

  const resetUrl = `${getClientOrigin()}/reset-password/${rawToken}`;

  try {
    await sendEmail({
      to: user.email,
      subject: 'Reset your password',
      text: `You requested a password reset. Visit this link to choose a new password: ${resetUrl}. This link expires in 1 hour. If you didn't request this, you can ignore this email.`,
      html: `<p>You requested a password reset.</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>This link expires in 1 hour. If you didn't request this, you can ignore this email.</p>`,
    });
  } catch (err) {
    console.error('Failed to send password reset email:', err);
  }

  res.status(200).json({
    ...genericResponse,
    // DEV/TEST CONVENIENCE ONLY - never expose in production
    ...(process.env.NODE_ENV !== 'production' && { devResetToken: rawToken }),
  });
});

// @desc    Reset password using the token emailed to the user
// @route   POST /api/auth/reset-password/:token
// @access  Public
const resetPassword = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpires: { $gt: new Date() },
  }).select('+passwordResetTokenHash +passwordResetExpires +password');

  if (!user) {
    res.status(400).json({ message: 'Invalid or expired password reset token' });
    return;
  }

  user.password = password; // pre-save hook re-hashes
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  res.status(200).json({ message: 'Password has been reset successfully' });
});

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
};
