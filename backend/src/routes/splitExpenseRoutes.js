const express = require('express');
const {
  getSplitExpenses,
  getSplitExpenseById,
  createSplitExpense,
  updateSplitExpense,
  deleteSplitExpense,
  getSplitExpenseSummary,
  getSplitExpensePayments,
  createSplitExpensePayment,
  deleteSplitExpensePayment,
} = require('../controllers/splitExpenseController');
const { protect } = require('../middleware/authMiddleware');
const {
  createSplitExpenseValidator,
  updateSplitExpenseValidator,
  createSplitExpensePaymentValidator,
} = require('../middleware/validators/splitExpenseValidators');

const router = express.Router();

router.use(protect);

// IMPORTANT: /summary must be registered before /:id, same pitfall as
// /loans/summary and /recurring/generate-due.
router.get('/summary', getSplitExpenseSummary);

router.route('/').get(getSplitExpenses).post(createSplitExpenseValidator, createSplitExpense);

router
  .route('/:id')
  .get(getSplitExpenseById)
  .put(updateSplitExpenseValidator, updateSplitExpense)
  .delete(deleteSplitExpense);

router
  .route('/:id/payments')
  .get(getSplitExpensePayments)
  .post(createSplitExpensePaymentValidator, createSplitExpensePayment);

router.delete('/:id/payments/:paymentId', deleteSplitExpensePayment);

module.exports = router;
