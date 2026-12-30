const express = require('express');
const router = express.Router();
const { register, login, getMe, updateProfile, ownerSetup } = require('../controllers/authController');
const { auth } = require('../middleware/auth');
const { acceptAgentInvitation } = require('../controllers/accountManagementController');

router.post('/register', register);
router.post('/agent-invitations/accept', acceptAgentInvitation);
router.post('/owner-setup', ownerSetup);
router.post('/login', login);
router.get('/me', auth, getMe);
router.put('/profile', auth, updateProfile);

module.exports = router;
