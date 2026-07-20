const Category = require('../models/Category');
const asyncHandler = require('../utils/asyncHandler');

const isGlobalCategory = (category) => category.isDefault === true || category.createdBy === null;

// @desc    Get global + own personal categories
// @route   GET /api/categories
// @access  Private
const getCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find({
    $or: [{ createdBy: null }, { createdBy: req.user.id }],
  }).sort({ isDefault: -1, name: 1 });

  res.status(200).json({ data: categories });
});

// @desc    Create a personal category
// @route   POST /api/categories
// @access  Private
const createCategory = asyncHandler(async (req, res) => {
  const { name, icon, color } = req.body;

  const category = await Category.create({
    name,
    icon,
    color,
    isDefault: false,
    createdBy: req.user.id,
  });

  res.status(201).json({ data: category });
});

// @desc    Update a category (own personal, or global if admin)
// @route   PUT /api/categories/:id
// @access  Private
const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);

  if (!category) {
    res.status(404).json({ message: 'Category not found' });
    return;
  }

  if (isGlobalCategory(category)) {
    if (req.user.role !== 'admin') {
      res.status(403).json({ message: 'Only admins can edit global categories' });
      return;
    }
  } else if (category.createdBy.toString() !== req.user.id.toString() && req.user.role !== 'admin') {
    res.status(403).json({ message: 'Not authorized to edit this category' });
    return;
  }

  const { name, icon, color } = req.body;
  if (name !== undefined) category.name = name;
  if (icon !== undefined) category.icon = icon;
  if (color !== undefined) category.color = color;

  await category.save();

  res.status(200).json({ data: category });
});

// @desc    Delete a category (own personal, or global if admin)
// @route   DELETE /api/categories/:id
// @access  Private
const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);

  if (!category) {
    res.status(404).json({ message: 'Category not found' });
    return;
  }

  if (isGlobalCategory(category)) {
    if (req.user.role !== 'admin') {
      res.status(403).json({ message: 'Only admins can delete global categories' });
      return;
    }
  } else if (category.createdBy.toString() !== req.user.id.toString() && req.user.role !== 'admin') {
    res.status(403).json({ message: 'Not authorized to delete this category' });
    return;
  }

  await category.deleteOne();

  res.status(200).json({ message: 'Category deleted successfully' });
});

module.exports = { getCategories, createCategory, updateCategory, deleteCategory };
