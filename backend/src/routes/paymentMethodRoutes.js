const express = require('express');
const {
  getPaymentMethods,
  createPaymentMethod,
  updatePaymentMethod,
  deletePaymentMethod,
} = require('../controllers/paymentMethodController');
const { protect } = require('../middleware/authMiddleware');
const {
  createPaymentMethodValidator,
  updatePaymentMethodValidator,
} = require('../middleware/validators/paymentMethodValidators');

const router = express.Router();

router.use(protect);

router.route('/').get(getPaymentMethods).post(createPaymentMethodValidator, createPaymentMethod);

router.route('/:id').put(updatePaymentMethodValidator, updatePaymentMethod).delete(deletePaymentMethod);

module.exports = router;
