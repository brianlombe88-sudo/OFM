const express = require('express');
const router = express.Router();
const { trackEvent, getSellerAnalytics } = require('../controllers/analyticsController');
const { auth } = require('../middleware/auth');

router.post('/event', trackEvent);
router.get('/seller', auth, getSellerAnalytics);

module.exports = router;
