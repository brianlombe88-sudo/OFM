const express = require('express');
const router = express.Router();
const {
  getAvailableJobs,
  acceptJob,
  getMyDeliveries,
  updateDeliveryStatus,
  completeDelivery
} = require('../controllers/deliveryController');
const { auth, authorize, requireVerifiedAccount } = require('../middleware/auth');

router.get('/', auth, authorize(['transporter']), requireVerifiedAccount, getAvailableJobs);
router.get('/my', auth, authorize(['transporter']), requireVerifiedAccount, getMyDeliveries);
router.post('/accept', auth, authorize(['transporter']), requireVerifiedAccount, acceptJob);
router.put('/status', auth, authorize(['transporter', 'admin']), requireVerifiedAccount, updateDeliveryStatus);
router.post('/complete', auth, authorize(['transporter']), requireVerifiedAccount, completeDelivery);

module.exports = router;
