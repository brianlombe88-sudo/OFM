const express = require('express');
const router = express.Router();
const { auth, admin } = require('../middleware/auth');
const {
  createManagedAccount, createAgentInvitation, listPendingAgents,
  reviewAgent, revokeAgentInvitation
} = require('../controllers/accountManagementController');
const {
  listUsers, listListings, updateUserStatus, moderateProduct, createFeaturedPromotion,
  listPromotions, listSecurityAlerts, updateSecurityAlert, listAuditLogs
} = require('../controllers/adminSecurityController');

router.use(auth, admin);
router.get('/users', listUsers);
router.post('/accounts', createManagedAccount);
router.post('/agent-invitations', createAgentInvitation);
router.get('/agents/pending', listPendingAgents);
router.patch('/agents/review', reviewAgent);
router.patch('/agent-invitations/:id/revoke', revokeAgentInvitation);
router.get('/listings', listListings);
router.patch('/users/status', updateUserStatus);
router.patch('/listings/moderate', moderateProduct);
router.post('/promotions/featured', createFeaturedPromotion);
router.get('/promotions', listPromotions);
router.get('/security-alerts', listSecurityAlerts);
router.patch('/security-alerts', updateSecurityAlert);
router.get('/audit-logs', listAuditLogs);

module.exports = router;
