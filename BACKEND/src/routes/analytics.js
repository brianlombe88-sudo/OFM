const express = require('express');
const router = express.Router();
const { trackEvent, getSellerAnalytics } = require('../controllers/analyticsController');
const { auth, admin } = require('../middleware/auth');
const { getAdminIntelligence } = require('../controllers/intelligenceController');

router.post('/event', trackEvent);
router.get('/seller', auth, getSellerAnalytics);
router.get('/admin', auth, admin, getAdminIntelligence);

module.exports = router;
