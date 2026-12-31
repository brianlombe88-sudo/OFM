const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const { submitIdentityVerification } = require('../controllers/identityVerificationController');

router.post('/submit', auth, submitIdentityVerification);
module.exports = router;
