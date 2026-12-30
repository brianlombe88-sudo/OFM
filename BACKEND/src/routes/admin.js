const express = require('express');
const router = express.Router();
const {
  getDashboardStats,
  getUsers,
  getProducts,
  getTransactions
} = require('../controllers/adminController');
const { updateUserStatus, moderateProduct } = require('../controllers/adminSecurityController');
const { createAdminAccount, listPendingAgents, reviewAgent } = require('../controllers/agentController');
const { auth, admin } = require('../middleware/auth');

router.get('/dashboard', auth, admin, getDashboardStats);
router.get('/users', auth, admin, getUsers);
router.get('/products', auth, admin, getProducts);
router.get('/transactions', auth, admin, getTransactions);
router.post('/accounts', auth, admin, createAdminAccount);
router.get('/agent-approvals', auth, admin, listPendingAgents);
router.patch('/agent-approvals/:id', auth, admin, reviewAgent);

// Compatibility routes now use reason-required, audited and reversible enforcement.
router.post('/suspend-user', auth, admin, (req, res, next) => {
  req.body = { ...(req.body || {}), action: 'suspend' };
  return updateUserStatus(req, res, next);
});
router.post('/remove-product', auth, admin, (req, res, next) => {
  req.body = { ...(req.body || {}), action: 'hide', productId: req.body?.productId };
  return moderateProduct(req, res, next);
});

module.exports = router;
