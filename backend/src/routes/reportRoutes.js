const express = require('express');
const { getSummary, getDashboardSummary, exportCsv } = require('../controllers/reportController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/summary', getSummary);
router.get('/dashboard', getDashboardSummary);
router.get('/export/csv', exportCsv);

module.exports = router;
