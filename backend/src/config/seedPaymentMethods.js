const PaymentMethod = require('../models/PaymentMethod');

const DEFAULT_PAYMENT_METHODS = [
  { name: 'Cash', icon: 'money-bill', color: '#22c55e' },
  { name: 'Credit Card', icon: 'credit-card', color: '#3b82f6' },
  { name: 'Debit Card', icon: 'credit-card', color: '#6366f1' },
  { name: 'Bank Transfer', icon: 'building-columns', color: '#0ea5e9' },
  { name: 'UPI', icon: 'mobile-screen', color: '#f97316' },
  { name: 'Digital Wallet', icon: 'wallet', color: '#a855f7' },
  { name: 'Other', icon: 'ellipsis', color: '#6b7280' },
];

/**
 * Idempotently ensure the default global payment methods exist.
 * Intended to be called once from server.js after the DB connects.
 * Must NOT be invoked from app.js so it never runs during tests.
 */
const seedPaymentMethods = async () => {
  for (const pm of DEFAULT_PAYMENT_METHODS) {
    // eslint-disable-next-line no-await-in-loop
    await PaymentMethod.updateOne(
      { name: pm.name, isDefault: true, createdBy: null },
      { $setOnInsert: { ...pm, isDefault: true, createdBy: null } },
      { upsert: true }
    );
  }
  console.log('Default payment methods ensured.');
};

module.exports = seedPaymentMethods;
