const express = require('express');
const router = express.Router();
const { auth, admin } = require('../middleware/auth');
const {
  listUsers, listListings, updateUserStatus, moderateProduct, createFeaturedPromotion,
  listPromotions, listSecurityAlerts, updateSecurityAlert, listAuditLogs
} = require('../controllers/adminSecurityController');
const { listIdentitySubmissions, getIdentityDocument, reviewIdentitySubmission } = require('../controllers/identityVerificationController');

router.use(auth, admin);
router.get('/users', listUsers);
router.get('/listings', listListings);
router.patch('/users/status', updateUserStatus);
router.patch('/listings/moderate', moderateProduct);
router.post('/promotions/featured', createFeaturedPromotion);
router.get('/promotions', listPromotions);
router.get('/security-alerts', listSecurityAlerts);
router.patch('/security-alerts', updateSecurityAlert);
router.get('/audit-logs', listAuditLogs);
router.get('/verifications', listIdentitySubmissions);
router.get('/verifications/:userId/:kind', getIdentityDocument);
router.patch('/verifications', reviewIdentitySubmission);

module.exports = router;
