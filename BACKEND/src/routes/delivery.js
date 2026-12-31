const express = require('express');
const router = express.Router();
const {
  getAvailableJobs,
  acceptJob,
  getMyDeliveries,
  updateDeliveryStatus,
  completeDelivery
} = require('../controllers/deliveryController');
const { auth, authorize, requireIdentityVerification } = require('../middleware/auth');

router.get('/', auth, authorize(['transporter']), requireIdentityVerification, getAvailableJobs);
router.get('/my', auth, authorize(['transporter']), getMyDeliveries);
router.post('/accept', auth, authorize(['transporter']), acceptJob);
router.put('/status', auth, authorize(['transporter', 'admin']), requireIdentityVerification, updateDeliveryStatus);
router.post('/complete', auth, authorize(['transporter']), completeDelivery);

module.exports = router;
