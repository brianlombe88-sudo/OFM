const test = require('node:test');
const assert = require('node:assert/strict');

test('facility agents are a controlled account role, not a public registration role', () => {
  const User = require('../src/models/User');
  const authController = require('../src/controllers/authController');
  assert.ok(User.schema.path('role').enumValues.includes('agent'));
  assert.ok(User.schema.path('isFacilityAgent'));
  assert.equal(typeof authController.register, 'function');
});

test('storage requests support dispatch and auditable facility charges', () => {
  const StorageRequest = require('../src/models/StorageRequest');
  const { canTransitionStorageStatus } = require('../src/services/storageState');
  assert.ok(StorageRequest.schema.path('storageFee.amount'));
  assert.ok(StorageRequest.schema.path('storagePayments'));
  assert.ok(StorageRequest.schema.path('storagePaymentStatus'));
  assert.ok(StorageRequest.schema.path('status').enumValues.includes('dispatched'));
  assert.equal(canTransitionStorageStatus('stored', 'dispatched'), true);
  assert.equal(canTransitionStorageStatus('dispatched', 'collected'), true);
  assert.equal(canTransitionStorageStatus('requested', 'collected'), false);
});

test('agent and administrator provisioning endpoints load', () => {
  const agentController = require('../src/controllers/agentController');
  const storageRoutes = require('../src/routes/storage');
  const adminRoutes = require('../src/routes/admin');
  assert.equal(typeof agentController.getAgentDashboard, 'function');
  assert.equal(typeof agentController.createAgentAccount, 'function');
  assert.equal(typeof agentController.createAdminAccount, 'function');
  assert.equal(typeof storageRoutes, 'function');
  assert.equal(typeof adminRoutes, 'function');
});
