const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');

const authRoutes = require('./routes/authRoutes');
const expenseRoutes = require('./routes/expenseRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const paymentMethodRoutes = require('./routes/paymentMethodRoutes');
const budgetRoutes = require('./routes/budgetRoutes');
const recurringRoutes = require('./routes/recurringRoutes');
const loanRoutes = require('./routes/loanRoutes');
const interestPresetRoutes = require('./routes/interestPresetRoutes');
const reminderRoutes = require('./routes/reminderRoutes');
const splitExpenseRoutes = require('./routes/splitExpenseRoutes');
const reportRoutes = require('./routes/reportRoutes');
const adminRoutes = require('./routes/adminRoutes');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

/**
 * Builds and returns a fully configured Express app.
 * IMPORTANT: This module must have NO side effects regarding DB connections
 * or listening on a port - that is handled exclusively by server.js. Tests
 * require this module directly and manage their own DB connection via
 * mongodb-memory-server.
 */
const app = express();

// Security & core middleware
app.use(helmet());

// CLIENT_URL may be a single origin or a comma-separated list (useful in dev,
// where Vite's default port is 5173 but some setups use 3000).
const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests with no origin (curl, server-to-server health checks)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

// Static file serving for uploaded receipts
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/payment-methods', paymentMethodRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/recurring', recurringRoutes);
app.use('/api/loans', loanRoutes);
app.use('/api/interest-presets', interestPresetRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/split-expenses', splitExpenseRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);

// 404 + centralized error handler
app.use(notFound);
app.use(errorHandler);

module.exports = app;
