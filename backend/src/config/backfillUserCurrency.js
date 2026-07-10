const User = require('../models/User');

/**
 * Backfills the `currency` field to 'INR' for any pre-existing users that
 * predate the field's introduction. Cheap and safe to run on every boot -
 * becomes a no-op once every user document has the field set.
 */
const backfillUserCurrency = async () => {
  const result = await User.updateMany(
    { currency: { $exists: false } },
    { $set: { currency: 'INR' } }
  );
  console.log(`User currency backfill: ${result.modifiedCount || 0} user(s) updated.`);
};

module.exports = backfillUserCurrency;
