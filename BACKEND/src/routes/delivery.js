const express = require('express');
const router = express.Router();
const {
  getAvailableJobs,
  acceptJob,
  getMyDeliveries,
  updateDeliveryStatus,
  completeDelivery
} = require('../controllers/deliveryController');
const { auth, authorize } = require('../middleware/auth');
const { requireAccountVerification } = require('../middleware/requireAccountVerification');

router.get('/', auth, authorize(['transporter']), requireAccountVerification, getAvailableJobs);
router.get('/my', auth, authorize(['transporter']), requireAccountVerification, getMyDeliveries);
router.post('/accept', auth, authorize(['transporter']), requireAccountVerification, acceptJob);
router.put('/status', auth, authorize(['transporter', 'admin']), requireAccountVerification, updateDeliveryStatus);
router.post('/complete', auth, authorize(['transporter']), requireAccountVerification, completeDelivery);

module.exports = router;
