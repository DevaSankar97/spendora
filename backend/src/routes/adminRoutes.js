const express = require('express');
const {
  getUsers,
  updateUser,
  deleteUser,
  getStats,
  getAllExpenses,
  getGlobalCategories,
  createGlobalCategory,
  updateGlobalCategory,
  deleteGlobalCategory,
  getGlobalPaymentMethods,
  createGlobalPaymentMethod,
  updateGlobalPaymentMethod,
  deleteGlobalPaymentMethod,
  getGlobalInterestPresets,
  createGlobalInterestPreset,
  updateGlobalInterestPreset,
  deleteGlobalInterestPreset,
} = require('../controllers/adminController');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const {
  createCategoryValidator,
  updateCategoryValidator,
} = require('../middleware/validators/categoryValidators');
const {
  createPaymentMethodValidator,
  updatePaymentMethodValidator,
} = require('../middleware/validators/paymentMethodValidators');
const {
  createInterestPresetValidator,
  updateInterestPresetValidator,
} = require('../middleware/validators/interestPresetValidators');
const {
  listUsersValidator,
  listAllExpensesValidator,
} = require('../middleware/validators/adminValidators');

const router = express.Router();

// Every route below requires a valid JWT AND role === 'admin' (double-checked here).
router.use(protect, adminOnly);

router.get('/users', listUsersValidator, getUsers);
router.put('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);

router.get('/stats', getStats);

router.get('/expenses', listAllExpensesValidator, getAllExpenses);

router
  .route('/categories')
  .get(getGlobalCategories)
  .post(createCategoryValidator, createGlobalCategory);

router
  .route('/categories/:id')
  .put(updateCategoryValidator, updateGlobalCategory)
  .delete(deleteGlobalCategory);

router
  .route('/payment-methods')
  .get(getGlobalPaymentMethods)
  .post(createPaymentMethodValidator, createGlobalPaymentMethod);

router
  .route('/payment-methods/:id')
  .put(updatePaymentMethodValidator, updateGlobalPaymentMethod)
  .delete(deleteGlobalPaymentMethod);

router
  .route('/interest-presets')
  .get(getGlobalInterestPresets)
  .post(createInterestPresetValidator, createGlobalInterestPreset);

router
  .route('/interest-presets/:id')
  .put(updateInterestPresetValidator, updateGlobalInterestPreset)
  .delete(deleteGlobalInterestPreset);

module.exports = router;
