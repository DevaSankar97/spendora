const express = require('express');
const {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = require('../controllers/categoryController');
const { protect } = require('../middleware/authMiddleware');
const {
  createCategoryValidator,
  updateCategoryValidator,
} = require('../middleware/validators/categoryValidators');

const router = express.Router();

router.use(protect);

router.route('/').get(getCategories).post(createCategoryValidator, createCategory);

router.route('/:id').put(updateCategoryValidator, updateCategory).delete(deleteCategory);

module.exports = router;
