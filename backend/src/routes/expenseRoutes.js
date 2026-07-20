const express = require('express');
const {
  getExpenses,
  createExpense,
  getExpenseById,
  updateExpense,
  deleteExpense,
} = require('../controllers/expenseController');
const { protect } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');
const {
  createExpenseValidator,
  updateExpenseValidator,
  listExpenseValidator,
} = require('../middleware/validators/expenseValidators');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(listExpenseValidator, getExpenses)
  .post(upload.single('receipt'), createExpenseValidator, createExpense);

router
  .route('/:id')
  .get(getExpenseById)
  .put(upload.single('receipt'), updateExpenseValidator, updateExpense)
  .delete(deleteExpense);

module.exports = router;
