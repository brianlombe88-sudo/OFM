const express = require('express');
const router = express.Router();
const { register, login, getMe, updateProfile, ownerSetup } = require('../controllers/authController');
const { auth } = require('../middleware/auth');

// Public self-registration is deliberately limited to buyers.
// Farmer, transporter and facility-agent accounts require private invitations.
const publicBuyerRegistrationOnly = (req, res, next) => {
  const requestedRole = req.body?.role;
  if (requestedRole !== undefined &&
      (typeof requestedRole !== 'string' || requestedRole.trim().toLowerCase() !== 'buyer')) {
    return res.status(403).json({ message: 'This account type requires an authorised private invitation.' });
  }
  return next();
};

router.post('/register', publicBuyerRegistrationOnly, register);
router.post('/owner-setup', ownerSetup);
router.post('/login', login);
router.get('/me', auth, getMe);
router.put('/profile', auth, updateProfile);

// Feature-specific onboarding is mounted under the existing auth namespace.
// The canonical auth controller and authentication middleware remain unchanged.
router.use('/managed', require('./managedAccounts'));

module.exports = router;
module.exports.publicBuyerRegistrationOnly = publicBuyerRegistrationOnly;
