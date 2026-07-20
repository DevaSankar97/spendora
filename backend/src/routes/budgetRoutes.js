const express = require('express');
const {
  getBudgets,
  getBudgetStatus,
  createBudget,
  updateBudget,
  deleteBudget,
} = require('../controllers/budgetController');
const { protect } = require('../middleware/authMiddleware');
const {
  createBudgetValidator,
  updateBudgetValidator,
  budgetStatusValidator,
} = require('../middleware/validators/budgetValidators');

const router = express.Router();

router.use(protect);

// IMPORTANT: /status must be registered before /:id to avoid "status" being
// captured as an :id param.
router.get('/status', budgetStatusValidator, getBudgetStatus);

router.route('/').get(getBudgets).post(createBudgetValidator, createBudget);

router.route('/:id').put(updateBudgetValidator, updateBudget).delete(deleteBudget);

module.exports = router;
