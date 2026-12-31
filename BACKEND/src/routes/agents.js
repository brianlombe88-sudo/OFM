const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const {
  createInvitation, registerInvitedAgent, listPendingAgents, reviewAgent
} = require('../controllers/agentController');

router.post('/register-invited', registerInvitedAgent);
router.post('/invitations', auth, createInvitation);
router.get('/applications', auth, listPendingAgents);
router.patch('/applications/:id/review', auth, reviewAgent);

module.exports = router;
