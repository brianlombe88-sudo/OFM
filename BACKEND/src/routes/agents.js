const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const {
  createInvitation, registerInvitedAgent, listPendingAgents, reviewAgent,
  listPendingVerification, reviewManagedAccount
} = require('../controllers/agentController');

router.post('/register-invited', registerInvitedAgent);
router.post('/invitations', auth, createInvitation);
router.get('/applications', auth, listPendingAgents);
router.patch('/applications/:id/review', auth, reviewAgent);
router.get('/accounts/verification', auth, listPendingVerification);
router.patch('/accounts/:id/verification', auth, reviewManagedAccount);

module.exports = router;
