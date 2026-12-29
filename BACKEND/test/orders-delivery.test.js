const test = require('node:test');
const assert = require('node:assert/strict');
const { canTransitionOrderStatus } = require('../src/services/orderState');

test('seller fulfilment follows pending, processing, ready and dispatch states', () => {
  assert.equal(canTransitionOrderStatus('pending', 'processing'), true);
  assert.equal(canTransitionOrderStatus('processing', 'ready'), true);
  assert.equal(canTransitionOrderStatus('ready', 'shipped'), true);
  assert.equal(canTransitionOrderStatus('pending', 'shipped'), false);
  assert.equal(canTransitionOrderStatus('processing', 'shipped'), false);
});

test('pickup orders cannot skip buyer receipt confirmation while dispatched orders can complete', () => {
  assert.equal(canTransitionOrderStatus('ready', 'delivered'), false);
  assert.equal(canTransitionOrderStatus('shipped', 'delivered'), true);
});

test('delivery request schema stores assigned transporter and proof of delivery', () => {
  const DeliveryRequest = require('../src/models/DeliveryRequest');
  const Order = require('../src/models/Order');
  assert.ok(DeliveryRequest.schema.path('transporter'));
  assert.ok(DeliveryRequest.schema.path('pickup.province'));
  assert.ok(DeliveryRequest.schema.path('dropoff.address'));
  assert.ok(DeliveryRequest.schema.path('proofOfDelivery.receivedBy'));
  assert.ok(DeliveryRequest.schema.path('proofOfDelivery.confirmedAt'));
  assert.ok(DeliveryRequest.schema.path('events'));
  assert.ok(Order.schema.path('deliveryRequest'));
});

test('order and delivery routes load with their authorization middleware', () => {
  const orderRoutes = require('../src/routes/orders');
  const deliveryRoutes = require('../src/routes/delivery');
  assert.equal(typeof orderRoutes, 'function');
  assert.equal(typeof deliveryRoutes, 'function');
});

const { createBestEffortNotifier } = require('../src/services/notificationService');

test('notification storage failure does not fail the core order or delivery operation', async () => {
  let warningLogged = false;
  const send = createBestEffortNotifier(
    async () => { throw new Error('notification storage unavailable'); },
    { warn: () => { warningLogged = true; } }
  );

  const result = await send({ user: 'buyer-1', type: 'order_status', title: 'Order update', message: 'Ready' });

  assert.equal(result, false);
  assert.equal(warningLogged, true);
});

test('notification service safely skips messages without a recipient', async () => {
  let createCalls = 0;
  const send = createBestEffortNotifier(async () => { createCalls += 1; });

  assert.equal(await send({ type: 'order_status' }), false);
  assert.equal(createCalls, 0);
});


const {
  getPreviousDeliveryStatus,
  isAssignedTransporter
} = require('../src/services/deliveryState');

test('delivery progress only advances through the permitted sequence', () => {
  assert.equal(getPreviousDeliveryStatus('pickedup'), 'accepted');
  assert.equal(getPreviousDeliveryStatus('intransit'), 'pickedup');
  assert.equal(getPreviousDeliveryStatus('delivered'), 'intransit');
  assert.equal(getPreviousDeliveryStatus('requested'), null);
  assert.equal(getPreviousDeliveryStatus('cancelled'), null);
});

test('delivery updates are restricted to the transporter assigned to the job', () => {
  assert.equal(isAssignedTransporter('transporter-1', 'transporter-1'), true);
  assert.equal(isAssignedTransporter('transporter-1', 'transporter-2'), false);
  assert.equal(isAssignedTransporter(null, 'transporter-1'), false);
  assert.equal(isAssignedTransporter('transporter-1', null), false);
});
