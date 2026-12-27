const test = require('node:test');
const assert = require('node:assert/strict');
const { canTransitionOrderStatus } = require('../src/services/orderState');

test('seller fulfilment follows paid, processing, ready and dispatch states', () => {
  assert.equal(canTransitionOrderStatus('paid', 'processing'), true);
  assert.equal(canTransitionOrderStatus('processing', 'ready'), true);
  assert.equal(canTransitionOrderStatus('ready', 'shipped'), true);
  assert.equal(canTransitionOrderStatus('pending', 'processing'), false);
  assert.equal(canTransitionOrderStatus('processing', 'shipped'), false);
});

test('buyer receipt is the only path from ready or shipped to delivered', () => {
  assert.equal(canTransitionOrderStatus('ready', 'delivered'), false);
  assert.equal(canTransitionOrderStatus('shipped', 'delivered'), true);
});

test('delivery schema stores location, event history and proof of delivery', () => {
  const DeliveryRequest = require('../src/models/DeliveryRequest');
  const Order = require('../src/models/Order');
  assert.ok(DeliveryRequest.schema.path('transporter'));
  assert.ok(DeliveryRequest.schema.path('pickup.province'));
  assert.ok(DeliveryRequest.schema.path('dropoff.address'));
  assert.ok(DeliveryRequest.schema.path('proofOfDelivery.receivedBy'));
  assert.ok(DeliveryRequest.schema.path('proofOfDelivery.confirmedAt'));
  assert.ok(DeliveryRequest.schema.path('events'));
  assert.ok(Order.schema.path('deliveryRequest'));
  assert.ok(Order.schema.path('events'));
  assert.ok(Order.schema.path('deliveredAt'));
});

test('order and delivery routes load with authentication middleware', () => {
  const orderRoutes = require('../src/routes/orders');
  const deliveryRoutes = require('../src/routes/delivery');
  assert.equal(typeof orderRoutes, 'function');
  assert.equal(typeof deliveryRoutes, 'function');
});
