const InterestPreset = require('../models/InterestPreset');

// "100 rupees loan means 1 rupee interest" = 1% per month on the principal,
// which is the most common informal-lending rate. These are starting
// presets an admin can freely edit/add-to/remove from Admin -> Interest
// Rates - see InterestPreset.js for why editing these never changes
// existing loans.
const DEFAULT_INTEREST_PRESETS = [
  { name: 'No interest', interestType: 'none', rate: 0 },
  { name: '1% per month', interestType: 'percent_monthly', rate: 1 },
  { name: '2% per month', interestType: 'percent_monthly', rate: 2 },
  { name: '3% per month', interestType: 'percent_monthly', rate: 3 },
];

/**
 * Idempotently ensure the default global interest-rate presets exist.
 * Intended to be called once from server.js after the DB connects.
 * Must NOT be invoked from app.js so it never runs during tests.
 */
const seedInterestPresets = async () => {
  for (const preset of DEFAULT_INTEREST_PRESETS) {
    // eslint-disable-next-line no-await-in-loop
    await InterestPreset.updateOne(
      { name: preset.name, isDefault: true, createdBy: null },
      { $setOnInsert: { ...preset, isDefault: true, createdBy: null } },
      { upsert: true }
    );
  }
  console.log('Default interest-rate presets ensured.');
};

module.exports = seedInterestPresets;
