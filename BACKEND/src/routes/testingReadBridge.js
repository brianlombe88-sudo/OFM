const express = require('express');
const crypto = require('node:crypto');
const User = require('../models/User');

const router = express.Router();

// Aggregate role/account metadata only. No names, email addresses, phone numbers,
// password hashes, tokens, account documents, or write operations are exposed.
router.get('/bootstrap', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.set('Pragma', 'no-cache');

  if (process.env.OFM_TESTING_READ_API_ENABLED !== 'true') {
    return res.status(503).json({ message: 'The read-only testing bridge is disabled.' });
  }

  const expected = String(process.env.OFM_TESTING_READ_SECRET || '');
  const supplied = req.get('x-ofm-testing-read-key') || '';
  if (expected.length < 32 || supplied.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) {
    return res.status(401).json({ message: 'Unauthorised testing bridge request.' });
  }

  try {
    const roles = ['admin', 'farmer', 'buyer', 'marketeer', 'transporter'];
    const counts = {};
    await Promise.all(roles.map(async role => {
      counts[role] = {
        active: await User.countDocuments({ role, isActive: true }),
        inactive: await User.countDocuments({ role, isActive: false })
      };
    }));
    counts.facilityAgents = {
      active: await User.countDocuments({ isFacilityAgent: true, isActive: true }),
      inactive: await User.countDocuments({ isFacilityAgent: true, isActive: false })
    };

    return res.json({
      schemaVersion: 'ofm-role-metadata-v1',
      source: 'production',
      readOnly: true,
      roles,
      counts
    });
  } catch (error) {
    console.error('Testing bridge metadata read failed:', error.message);
    return res.status(500).json({ message: 'Testing metadata is temporarily unavailable.' });
  }
});

module.exports = router;
