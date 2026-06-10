const express = require('express');
const router = express.Router();
const User = require('../models/User');
const LoginEvent = require('../models/LoginEvent');

/**
 * GET /api/admin/events
 * Retrieve historical login events (sorted descending by timestamp)
 */
router.get('/events', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const events = await LoginEvent.find()
      .sort({ timestamp: -1 })
      .limit(limit);

    res.status(200).json(events);
  } catch (error) {
    console.error(`[Admin Events Error] ${error.message}`);
    res.status(500).json({ error: 'Failed to retrieve login attempts history' });
  }
});

/**
 * POST /api/admin/override
 * Block or unblock a user's account manually
 */
router.post('/override', async (req, res) => {
  try {
    const { username, action } = req.body; // action: 'block' or 'unblock'

    if (!username || !action) {
      return res.status(400).json({ error: 'Username and override action are required' });
    }

    const standardUsername = username.toLowerCase();
    const user = await User.findOne({ username: standardUsername });
    if (!user) {
      return res.status(404).json({ error: 'Target user account not found' });
    }

    const shouldBlock = action.toLowerCase() === 'block';
    user.isBlocked = shouldBlock;
    await user.save();

    // Broadcast the account status change via Socket.io
    const io = req.app.get('io');
    if (io) {
      io.emit('account_status_changed', {
        username: user.username,
        isBlocked: shouldBlock,
        message: `User @${user.username} has been manually ${shouldBlock ? 'Blocked' : 'Unblocked'}`
      });
    }

    console.log(`[Admin Override] User @${user.username} manually changed to: ${shouldBlock ? 'Blocked' : 'Active'}`);

    res.status(200).json({
      message: `User status overridden successfully. User is now ${shouldBlock ? 'Blocked' : 'Active'}.`,
      username: user.username,
      isBlocked: shouldBlock
    });

  } catch (error) {
    console.error(`[Admin Override Error] ${error.message}`);
    res.status(500).json({ error: 'Failed to override user account status' });
  }
});

/**
 * POST /api/admin/reset
 * Clear all login attempts and reset user block statuses
 */
router.post('/reset', async (req, res) => {
  try {
    await LoginEvent.deleteMany({});
    await User.updateMany({}, { isBlocked: false, trustedDevices: [] });

    // Broadcast reset trigger to all listening clients
    const io = req.app.get('io');
    if (io) {
      io.emit('system_reset', { message: 'System events history cleared, whitelisted devices removed, and accounts unlocked.' });
    }

    console.log('[Admin Reset] Cleared all login events, whitelisted devices, and unlocked user accounts.');
    res.status(200).json({ message: 'System state reset successfully.' });
  } catch (error) {
    console.error(`[Admin Reset Error] ${error.message}`);
    res.status(500).json({ error: 'Failed to reset system state' });
  }
});

module.exports = router;
