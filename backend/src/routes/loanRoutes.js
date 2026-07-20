const express = require('express');
const {
  getLoans,
  getLoanById,
  createLoan,
  updateLoan,
  deleteLoan,
  getLoanSummary,
  getLoanPayments,
  createLoanPayment,
  deleteLoanPayment,
} = require('../controllers/loanController');
const { protect } = require('../middleware/authMiddleware');
const {
  createLoanValidator,
  updateLoanValidator,
  listLoansValidator,
  createLoanPaymentValidator,
} = require('../middleware/validators/loanValidators');

const router = express.Router();

router.use(protect);

// IMPORTANT: /summary must be registered before /:id, or it would be
// captured as an :id param (same pitfall as /recurring/generate-due).
router.get('/summary', getLoanSummary);

router.route('/').get(listLoansValidator, getLoans).post(createLoanValidator, createLoan);

router
  .route('/:id')
  .get(getLoanById)
  .put(updateLoanValidator, updateLoan)
  .delete(deleteLoan);

router
  .route('/:id/payments')
  .get(getLoanPayments)
  .post(createLoanPaymentValidator, createLoanPayment);

router.delete('/:id/payments/:paymentId', deleteLoanPayment);

module.exports = router;
