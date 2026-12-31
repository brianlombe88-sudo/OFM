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
const { auth, authorize, requireVerifiedAccount } = require('../middleware/auth');
const { toggleProductLike } = require('../controllers/socialController');

router.get('/categories', getCategories);
router.post('/bulk', auth, authorize(['farmer', 'marketeer', 'admin']), requireVerifiedAccount, bulkUpdateProducts);
router.post('/:id/like', auth, toggleProductLike);
router.get('/mine', auth, authorize(['farmer', 'marketeer', 'admin']), getMyProducts);
router.get('/', getProducts);
router.get('/:id', getProduct);

router.post('/', auth, authorize(['farmer', 'marketeer']), requireVerifiedAccount, createProduct);
router.put('/:id', auth, requireVerifiedAccount, updateProduct);
router.delete('/:id', auth, requireVerifiedAccount, deleteProduct);

module.exports = router;
