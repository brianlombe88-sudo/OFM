const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const { listNotifications, markNotificationRead } = require('../controllers/notificationController');

router.get('/', auth, listNotifications);
router.patch('/:id/read', auth, markNotificationRead);

module.exports = router;
