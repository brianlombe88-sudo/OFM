const express = require('express');
const router = express.Router();
const {
  checkout, createOrder, getOrders, getOrder, updateOrderStatus,
  confirmPayment, confirmDelivery, openDispute
} = require('../controllers/orderController');
const { auth } = require('../middleware/auth');
const { requireAccountVerification } = require('../middleware/requireAccountVerification');

router.post('/checkout', auth, requireAccountVerification, checkout);
router.post('/', auth, requireAccountVerification, createOrder);
router.get('/', auth, requireAccountVerification, getOrders);
router.post('/:id/confirm-delivery', auth, requireAccountVerification, confirmDelivery);
router.post('/:id/disputes', auth, requireAccountVerification, openDispute);
router.get('/:id', auth, requireAccountVerification, getOrder);
router.put('/:id/status', auth, requireAccountVerification, updateOrderStatus);
router.post('/payment/confirm', auth, requireAccountVerification, confirmPayment);

module.exports = router;
