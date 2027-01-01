const express = require('express');
const router = express.Router();
const {
  createProduct,
  getMyProducts,
  getProducts,
  getProduct,
  updateProduct,
  deleteProduct,
  bulkUpdateProducts,
  getCategories
} = require('../controllers/productController');
const { auth, authorize } = require('../middleware/auth');
const { requireAccountVerification } = require('../middleware/requireAccountVerification');
const { toggleProductLike } = require('../controllers/socialController');

router.get('/categories', getCategories);
router.post('/bulk', auth, authorize(['farmer', 'marketeer', 'admin']), requireAccountVerification, bulkUpdateProducts);
router.post('/:id/like', auth, toggleProductLike);
router.get('/mine', auth, authorize(['farmer', 'marketeer', 'admin']), requireAccountVerification, getMyProducts);
router.get('/', getProducts);
router.get('/:id', getProduct);

router.post('/', auth, authorize(['farmer', 'marketeer']), requireAccountVerification, createProduct);
router.put('/:id', auth, requireAccountVerification, updateProduct);
router.delete('/:id', auth, requireAccountVerification, deleteProduct);

module.exports = router;
