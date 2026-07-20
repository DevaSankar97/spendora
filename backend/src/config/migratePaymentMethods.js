const PaymentMethod = require('../models/PaymentMethod');
const Expense = require('../models/Expense');
const RecurringExpense = require('../models/RecurringExpense');

// Maps legacy backend enum values AND the frontend's human labels
// (case-insensitively) to the canonical seeded PaymentMethod name.
// Anything unrecognized falls back to 'Other'.
const LEGACY_VALUE_TO_NAME = {
  cash: 'Cash',
  card: 'Credit Card',
  upi: 'UPI',
  bank: 'Bank Transfer',
  other: 'Other',
  'credit card': 'Credit Card',
  'debit card': 'Debit Card',
  'bank transfer': 'Bank Transfer',
  'digital wallet': 'Digital Wallet',
};

/**
 * Migrates any documents in the given collection whose paymentMethod field
 * is still a raw string (pre-migration schema) to the ObjectId of the
 * matching seeded PaymentMethod. Uses the raw MongoDB driver collection
 * (not the Mongoose model) to find/update these documents, since the
 * current Mongoose schema type is ObjectId and would throw cast errors
 * when reading string values through the model.
 *
 * Idempotent: once no string-typed paymentMethod values remain, this is a
 * no-op on every subsequent run.
 */
const migrateCollection = async (collection, nameToId, otherId) => {
  const legacyDocs = await collection.find({ paymentMethod: { $type: 'string' } }).toArray();

  let migratedCount = 0;

  for (const doc of legacyDocs) {
    const rawValue = (doc.paymentMethod || '').toString().trim().toLowerCase();
    const canonicalName = LEGACY_VALUE_TO_NAME[rawValue];
    const targetId = (canonicalName && nameToId.get(canonicalName)) || otherId;

    if (!targetId) {
      // eslint-disable-next-line no-continue
      continue;
    }

    // eslint-disable-next-line no-await-in-loop
    await collection.updateOne({ _id: doc._id }, { $set: { paymentMethod: targetId } });
    migratedCount += 1;
  }

  return migratedCount;
};

/**
 * Data migration for legacy string paymentMethod values on Expense (and,
 * defensively, RecurringExpense) documents. Must run AFTER
 * seedPaymentMethods() so the target PaymentMethod ids already exist.
 */
const migratePaymentMethods = async () => {
  const paymentMethods = await PaymentMethod.find({ createdBy: null });
  const nameToId = new Map(paymentMethods.map((pm) => [pm.name, pm._id]));
  const otherId = nameToId.get('Other');

  const expenseMigrated = await migrateCollection(Expense.collection, nameToId, otherId);
  const recurringMigrated = await migrateCollection(RecurringExpense.collection, nameToId, otherId);

  console.log(
    `Payment method migration: ${expenseMigrated} expense(s) and ${recurringMigrated} recurring expense(s) migrated from legacy string values.`
  );

  return { expenseMigrated, recurringMigrated };
};

module.exports = migratePaymentMethods;
