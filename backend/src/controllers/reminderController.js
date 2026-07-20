const asyncHandler = require('../utils/asyncHandler');
const { sendDueReminders } = require('../services/reminderService');

// @desc    Manually trigger the due-date/budget-alert reminder check for the
//          current user only (the daily cron job runs this for everyone -
//          this lets a user test it or trigger it on demand).
// @route   POST /api/reminders/send-now
// @access  Private
const sendRemindersNow = asyncHandler(async (req, res) => {
  const result = await sendDueReminders({ userId: req.user.id });
  res.status(200).json(result);
});

module.exports = { sendRemindersNow };
