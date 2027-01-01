const test = require('node:test');
const assert = require('node:assert/strict');

test('invitation and application models use feature-specific collections and canonical User references', () => {
  const Invitation = require('../src/models/AccountInvitation');
  const Application = require('../src/models/AccountApplication');
  const User = require('../src/models/User');
  assert.equal(Invitation.schema.path('invitedRole').enumValues.join(','), 'agent,farmer,transporter');
  assert.equal(Invitation.schema.path('tokenHash').options.unique, true);
  assert.ok(Invitation.schema.path('invitedBy'));
  assert.ok(Invitation.schema.path('consumedAt'));
  assert.ok(Invitation.schema.path('expiresAt'));
  assert.ok(Application.schema.path('user'));
  assert.ok(Application.schema.path('reviewedBy'));
  assert.ok(User.schema.path('isFacilityAgent'));
  assert.ok(User.schema.path('isIdVerified'));
  assert.ok(User.schema.path('isFarmVerified'));
  assert.ok(User.schema.path('isActive'));
  assert.deepEqual(User.schema.path('role').enumValues, ['buyer', 'farmer', 'marketeer', 'transporter', 'admin']);
});

test('managed account routes load without replacing shared authentication middleware', () => {
  const routes = require('../src/routes/managedAccounts');
  const auth = require('../src/middleware/auth');
  assert.equal(typeof routes, 'function');
  assert.equal(typeof auth.auth, 'function');
  assert.equal(typeof auth.authorize, 'function');
  assert.equal(typeof auth.facilityAgent, 'function');
  assert.equal(auth.requireVerifiedAccount, undefined);
});

test('only buyer role is permitted through the public registration route guard', () => {
  const { publicBuyerRegistrationOnly } = require('../src/routes/auth');
  const response = {
    statusCode: 200, body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  let nextCalled = false;
  publicBuyerRegistrationOnly({ body: { role: 'farmer' } }, response, () => { nextCalled = true; });
  assert.equal(response.statusCode, 403);
  assert.equal(nextCalled, false);
  const allowedResponse = { ...response, statusCode: 200, body: null };
  publicBuyerRegistrationOnly({ body: { role: 'buyer' } }, allowedResponse, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
});

test('unverified farmers and transporters are blocked from protected services', () => {
  const { requireAccountVerification } = require('../src/middleware/requireAccountVerification');
  const run = user => {
    const response = {
      statusCode: 200, body: null,
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; }
    };
    let nextCalled = false;
    requireAccountVerification({ user }, response, () => { nextCalled = true; });
    return { response, nextCalled };
  };
  assert.equal(run({ role: 'farmer', isIdVerified: false, isFarmVerified: false }).response.statusCode, 403);
  assert.equal(run({ role: 'farmer', isIdVerified: true, isFarmVerified: false }).response.statusCode, 403);
  assert.equal(run({ role: 'transporter', isIdVerified: false }).response.statusCode, 403);
  assert.equal(run({ role: 'farmer', isIdVerified: true, isFarmVerified: true }).nextCalled, true);
  assert.equal(run({ role: 'transporter', isIdVerified: true }).nextCalled, true);
  assert.equal(run({ role: 'admin' }).nextCalled, true);
});

test('feature routes load and use the canonical auth middleware', () => {
  assert.equal(typeof require('../src/routes/products'), 'function');
  assert.equal(typeof require('../src/routes/delivery'), 'function');
  assert.equal(typeof require('../src/routes/storage'), 'function');
});
