const express = require('express');
const { sendRemindersNow } = require('../controllers/reminderController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.post('/send-now', sendRemindersNow);

module.exports = router;
