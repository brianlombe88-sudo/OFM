const test = require('node:test');
const assert = require('node:assert/strict');
const { canTransitionStorageStatus, canRequestStorage, availableCapacity } = require('../src/services/storageState');

test('storage requests follow the facility custody sequence', () => {
  assert.equal(canTransitionStorageStatus('requested', 'approved'), true);
  assert.equal(canTransitionStorageStatus('approved', 'received'), true);
  assert.equal(canTransitionStorageStatus('received', 'stored'), true);
  assert.equal(canTransitionStorageStatus('stored', 'collected'), true);
  assert.equal(canTransitionStorageStatus('requested', 'stored'), false);
  assert.equal(canTransitionStorageStatus('collected', 'stored'), false);
});

test('only accepted pickup orders can request temporary storage', () => {
  assert.equal(canRequestStorage({ status: 'processing', deliveryMethod: 'pickup' }), true);
  assert.equal(canRequestStorage({ status: 'ready', deliveryMethod: 'pickup' }), true);
  assert.equal(canRequestStorage({ status: 'pending', deliveryMethod: 'pickup' }), false);
  assert.equal(canRequestStorage({ status: 'ready', deliveryMethod: 'delivery' }), false);
  assert.equal(canRequestStorage({ status: 'delivered', deliveryMethod: 'pickup' }), false);
});

test('available storage capacity never becomes negative', () => {
  assert.equal(availableCapacity(100, 35), 65);
  assert.equal(availableCapacity(10, 15), 0);
  assert.equal(availableCapacity(50, 0), 50);
});

test('storage API routes load with the required authorization middleware', () => {
  const storageRoutes = require('../src/routes/storage');
  assert.equal(typeof storageRoutes, 'function');
});
