const test = require('node:test');
const assert = require('node:assert/strict');
const { validateProductInput, ProductInputError } = require('../src/services/productInput');
const { canTransitionOrderStatus } = require('../src/services/orderState');
const { calculateOrderTotals } = require('../src/services/commissionService');
const { groupAmountsByCurrency } = require('../src/services/money');
const { verifyPayment } = require('../src/services/paymentService');
const { getJwtSecret } = require('../src/services/jwtSecret');
const orderController = require('../src/controllers/orderController');

test('product updates accept supported seller fields and preserve selected currency', () => {
  assert.deepEqual(
    validateProductInput({ title: '  Maize  ', price: 12.5, currency: 'ZMW' }, { partial: true }),
    { title: 'Maize', price: 12.5, currency: 'ZMW' }
  );
});

test('product updates reject ownership, internal, and moderation fields', () => {
  for (const body of [
    { seller: '507f1f77bcf86cd799439011' },
    { _id: '507f1f77bcf86cd799439011' },
    { isSoldOut: false },
    { rating: 5 }
  ]) {
    assert.throws(() => validateProductInput(body, { partial: true }), ProductInputError);
  }
});

test('product updates validate currency precision and nested location fields', () => {
  assert.throws(
    () => validateProductInput({ currency: 'XYZ' }, { partial: true }),
    /Currency is not supported/
  );
  assert.throws(
    () => validateProductInput({ currency: 'JPY', price: 10.5 }, { partial: true }),
    /valid currency precision/
  );
  assert.throws(
    () => validateProductInput({ location: { address: 'private' } }, { partial: true }),
    /Unsupported location field/
  );
});

test('payment-only order transitions cannot be forged through seller status updates', () => {
  assert.equal(canTransitionOrderStatus('pending', 'paid'), false);
  assert.equal(canTransitionOrderStatus('paid', 'processing'), true);
  assert.equal(canTransitionOrderStatus('processing', 'delivered'), false);
  assert.equal(canTransitionOrderStatus('shipped', 'delivered'), true);
});

test('financial calculations round to currency minor units and group unlike currencies', () => {
  const totals = calculateOrderTotals(1.005, 1, 0, 'USD');
  assert.equal(totals.subtotal, 1.01);
  assert.equal(calculateOrderTotals(10, 1, 0, 'JPY').subtotal, 10);
  assert.deepEqual(
    groupAmountsByCurrency([
      { amount: 10, currency: 'ZMW' },
      { amount: 12, currency: 'USD' },
      { amount: 1, currency: 'ZMW' }
    ], item => item.amount, item => item.currency),
    [{ currency: 'ZMW', amount: 11 }, { currency: 'USD', amount: 12 }]
  );
});

test('unsupported historical currency values are not silently grouped as NGN', () => {
  assert.deepEqual(
    groupAmountsByCurrency([
      { amount: 10, currency: undefined },
      { amount: 2, currency: 'XYZ' }
    ], item => item.amount, item => item.currency),
    [{ currency: 'NGN', amount: 10 }, { currency: 'XYZ', amount: 2 }]
  );
});

test('mock payment verification and fallback JWT secrets are disabled', async () => {
  await assert.rejects(verifyPayment('browser-reference'), error => error.statusCode === 503);
  const previousSecret = process.env.JWT_SECRET;
  delete process.env.JWT_SECRET;
  try {
    assert.throws(getJwtSecret, error => error.code === 'JWT_SECRET_MISSING');
  } finally {
    if (previousSecret !== undefined) process.env.JWT_SECRET = previousSecret;
  }
});

test('checkout and payment confirmation fail closed without provider verification', async () => {
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
  await orderController.checkout({}, response);
  assert.equal(response.statusCode, 503);
  assert.match(response.body.message, /verified payment provider/);

  const paymentResponse = { ...response, status: response.status, json: response.json, statusCode: 200 };
  await orderController.confirmPayment({}, paymentResponse);
  assert.equal(paymentResponse.statusCode, 503);
});
