const express = require('express');
const router = express.Router();
const { verifyEmail, resendEmailCode } = require('../controllers/emailVerificationController');

router.post('/verify', verifyEmail);
router.post('/resend', resendEmailCode);

module.exports = router;
