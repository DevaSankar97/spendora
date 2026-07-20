const express = require('express');
const {
  getInterestPresets,
  createInterestPreset,
  updateInterestPreset,
  deleteInterestPreset,
} = require('../controllers/interestPresetController');
const { protect } = require('../middleware/authMiddleware');
const {
  createInterestPresetValidator,
  updateInterestPresetValidator,
} = require('../middleware/validators/interestPresetValidators');

const router = express.Router();

router.use(protect);

router.route('/').get(getInterestPresets).post(createInterestPresetValidator, createInterestPreset);

router.route('/:id').put(updateInterestPresetValidator, updateInterestPreset).delete(deleteInterestPreset);

module.exports = router;
