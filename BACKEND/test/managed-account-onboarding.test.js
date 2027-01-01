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
