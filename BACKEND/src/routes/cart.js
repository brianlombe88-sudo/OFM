const express = require('express');
const router = express.Router();
const {
  getCart,
  addToCart,
  removeFromCart,
  updateCartItem,
  clearCart
} = require('../controllers/cartController');
const { auth } = require('../middleware/auth');
const { requireAccountVerification } = require('../middleware/requireAccountVerification');

router.get('/', auth, requireAccountVerification, getCart);
router.post('/add', auth, requireAccountVerification, addToCart);
router.post('/remove', auth, requireAccountVerification, removeFromCart);
router.put('/update', auth, requireAccountVerification, updateCartItem);
router.post('/clear', auth, requireAccountVerification, clearCart);

module.exports = router;
