const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Given a SplitExpense document and its SplitExpensePayment history,
 * returns each participant's paid/pending amounts plus expense-wide
 * totals - the shape used everywhere a split expense is returned.
 */
const computeSplitExpenseStatus = (splitExpense, payments) => {
  const participants = splitExpense.participants.map((p) => {
    const paid = payments
      .filter((pay) => pay.participantId.toString() === p._id.toString())
      .reduce((sum, pay) => sum + pay.amount, 0);
    const pending = Math.max(p.shareAmount - paid, 0);
    return {
      _id: p._id,
      name: p.name,
      contact: p.contact,
      shareAmount: p.shareAmount,
      totalPaid: round2(paid),
      pending: round2(pending),
      isSettled: pending <= 0,
    };
  });

  const totalShare = round2(participants.reduce((sum, p) => sum + p.shareAmount, 0));
  const totalPaid = round2(participants.reduce((sum, p) => sum + p.totalPaid, 0));
  const totalPending = round2(participants.reduce((sum, p) => sum + p.pending, 0));

  return {
    participants,
    totalShare,
    totalPaid,
    totalPending,
    isSettled: totalPending <= 0,
  };
};

/**
 * Fetches payments and returns a plain object combining the split
 * expense's own fields with its computed status fields.
 */
const serializeSplitExpenseWithStatus = async (doc) => {
  // eslint-disable-next-line global-require
  const SplitExpensePayment = require('../models/SplitExpensePayment');
  const payments = await SplitExpensePayment.find({ splitExpense: doc._id });
  const status = computeSplitExpenseStatus(doc, payments);
  return { ...doc.toObject(), ...status };
};

module.exports = { computeSplitExpenseStatus, serializeSplitExpenseWithStatus, round2 };
