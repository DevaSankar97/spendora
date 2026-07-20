const express = require('express');
const {
  getRecurringExpenses,
  createRecurringExpense,
  updateRecurringExpense,
  deleteRecurringExpense,
  generateDueExpenses,
} = require('../controllers/recurringController');
const { protect } = require('../middleware/authMiddleware');
const {
  createRecurringValidator,
  updateRecurringValidator,
} = require('../middleware/validators/recurringValidators');

const router = express.Router();

router.use(protect);

// IMPORTANT: /generate-due must be registered before /:id routes.
router.post('/generate-due', generateDueExpenses);

router.route('/').get(getRecurringExpenses).post(createRecurringValidator, createRecurringExpense);

router.route('/:id').put(updateRecurringValidator, updateRecurringExpense).delete(deleteRecurringExpense);

module.exports = router;
