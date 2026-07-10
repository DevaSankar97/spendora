const Category = require('../models/Category');

const DEFAULT_CATEGORIES = [
  { name: 'Food', icon: 'utensils', color: '#f97316' },
  { name: 'Transport', icon: 'car', color: '#3b82f6' },
  { name: 'Rent', icon: 'home', color: '#8b5cf6' },
  { name: 'Utilities', icon: 'bolt', color: '#eab308' },
  { name: 'Entertainment', icon: 'film', color: '#ec4899' },
  { name: 'Health', icon: 'heart', color: '#ef4444' },
  { name: 'Shopping', icon: 'bag', color: '#14b8a6' },
  { name: 'Other', icon: 'ellipsis', color: '#6b7280' },
];

/**
 * Idempotently ensure the default global categories exist.
 * Intended to be called once from server.js after the DB connects.
 * Must NOT be invoked from app.js so it never runs during tests.
 */
const seedDefaultCategories = async () => {
  for (const cat of DEFAULT_CATEGORIES) {
    // eslint-disable-next-line no-await-in-loop
    await Category.updateOne(
      { name: cat.name, isDefault: true, createdBy: null },
      { $setOnInsert: { ...cat, isDefault: true, createdBy: null } },
      { upsert: true }
    );
  }
  console.log('Default categories ensured.');
};

module.exports = seedDefaultCategories;
