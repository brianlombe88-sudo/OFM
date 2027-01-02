const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const {
  createInvitation,
  requestInvitationEmailCode,
  verifyInvitationEmailCode,
  registerInvitedAccount,
  listApplications,
  reviewApplication,
  listMyInvitations
} = require('../controllers/managedAccountController');

// Public invitation endpoints validate the single-use invitation token server-side.
router.post('/registration/request-code', requestInvitationEmailCode);
router.post('/registration/verify-code', verifyInvitationEmailCode);
router.post('/register-invited', registerInvitedAccount);

router.post('/invitations', auth, createInvitation);
router.get('/invitations/mine', auth, listMyInvitations);
router.get('/applications', auth, listApplications);
router.patch('/applications/:id/review', auth, reviewApplication);

module.exports = router;
