const InterestPreset = require('../models/InterestPreset');
const asyncHandler = require('../utils/asyncHandler');

const isGlobalPreset = (preset) => preset.isDefault === true || preset.createdBy === null;

// @desc    Get global + own personal interest-rate presets
// @route   GET /api/interest-presets
// @access  Private
const getInterestPresets = asyncHandler(async (req, res) => {
  const presets = await InterestPreset.find({
    $or: [{ createdBy: null }, { createdBy: req.user.id }],
  }).sort({ isDefault: -1, interestType: 1, rate: 1 });

  res.status(200).json({ data: presets });
});

// @desc    Create a personal interest-rate preset
// @route   POST /api/interest-presets
// @access  Private
const createInterestPreset = asyncHandler(async (req, res) => {
  const { name, interestType, rate } = req.body;

  const preset = await InterestPreset.create({
    name,
    interestType,
    rate: rate ?? 0,
    isDefault: false,
    createdBy: req.user.id,
  });

  res.status(201).json({ data: preset });
});

// @desc    Update a preset (own personal, or global if admin)
// @route   PUT /api/interest-presets/:id
// @access  Private
const updateInterestPreset = asyncHandler(async (req, res) => {
  const preset = await InterestPreset.findById(req.params.id);

  if (!preset) {
    res.status(404).json({ message: 'Interest preset not found' });
    return;
  }

  if (isGlobalPreset(preset)) {
    if (req.user.role !== 'admin') {
      res.status(403).json({ message: 'Only admins can edit global interest presets' });
      return;
    }
  } else if (
    preset.createdBy.toString() !== req.user.id.toString() &&
    req.user.role !== 'admin'
  ) {
    res.status(403).json({ message: 'Not authorized to edit this interest preset' });
    return;
  }

  const { name, interestType, rate } = req.body;
  if (name !== undefined) preset.name = name;
  if (interestType !== undefined) preset.interestType = interestType;
  if (rate !== undefined) preset.rate = rate;

  await preset.save();

  res.status(200).json({ data: preset });
});

// @desc    Delete a preset (own personal, or global if admin)
// @route   DELETE /api/interest-presets/:id
// @access  Private
const deleteInterestPreset = asyncHandler(async (req, res) => {
  const preset = await InterestPreset.findById(req.params.id);

  if (!preset) {
    res.status(404).json({ message: 'Interest preset not found' });
    return;
  }

  if (isGlobalPreset(preset)) {
    if (req.user.role !== 'admin') {
      res.status(403).json({ message: 'Only admins can delete global interest presets' });
      return;
    }
  } else if (
    preset.createdBy.toString() !== req.user.id.toString() &&
    req.user.role !== 'admin'
  ) {
    res.status(403).json({ message: 'Not authorized to delete this interest preset' });
    return;
  }

  await preset.deleteOne();

  res.status(200).json({ message: 'Interest preset deleted successfully' });
});

module.exports = {
  getInterestPresets,
  createInterestPreset,
  updateInterestPreset,
  deleteInterestPreset,
};
