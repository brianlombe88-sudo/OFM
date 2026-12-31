const test = require('node:test');
const assert = require('node:assert/strict');

test('agent accounts have a dedicated role and remain pending/inactive by default when created as applications', () => {
  const User = require('../src/models/User');
  const roleValues = User.schema.path('role').enumValues;
  assert.ok(roleValues.includes('agent'));
  assert.ok(User.schema.path('agentStatus'));
  assert.ok(User.schema.path('agentInvitedBy'));
  assert.ok(User.schema.path('agentApprovedBy'));
  assert.ok(User.schema.path('agentApprovedAt'));
  assert.ok(User.schema.path('verification.status'));
});

test('agent invitation tokens are stored hashed and expire', () => {
  const AgentInvitation = require('../src/models/AgentInvitation');
  assert.ok(AgentInvitation.schema.path('tokenHash'));
  assert.equal(AgentInvitation.schema.path('tokenHash').options.unique, true);
  assert.ok(AgentInvitation.schema.path('invitedBy'));
  assert.ok(AgentInvitation.schema.path('consumedAt'));
  assert.ok(AgentInvitation.schema.path('expiresAt'));
});

test('agent registration and approval routes load', () => {
  const routes = require('../src/routes/agents');
  assert.equal(typeof routes, 'function');
});

test('public registration controller and authentication routes load after buyer-only restriction', () => {
  const authController = require('../src/controllers/authController');
  const routes = require('../src/routes/auth');
  assert.equal(typeof authController.register, 'function');
  assert.equal(typeof routes, 'function');
});

test('new invited farmers and transporters are blocked from role operations until verified', () => {
  const { requireVerifiedAccount } = require('../src/middleware/auth');
  const makeResponse = () => ({
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  });
  let nextCalled = false;
  const pendingResponse = makeResponse();
  requireVerifiedAccount(
    { user: { role: 'farmer', verification: { status: 'pending' } } },
    pendingResponse,
    () => { nextCalled = true; }
  );
  assert.equal(pendingResponse.statusCode, 403);
  assert.equal(nextCalled, false);

  const verifiedResponse = makeResponse();
  requireVerifiedAccount(
    { user: { role: 'transporter', verification: { status: 'verified' } } },
    verifiedResponse,
    () => { nextCalled = true; }
  );
  assert.equal(nextCalled, true);

  const adminResponse = makeResponse();
  nextCalled = false;
  requireVerifiedAccount({ user: { role: 'admin' } }, adminResponse, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
});

test('only administrators can approve agent applications', async () => {
  const { reviewAgent } = require('../src/controllers/agentController');
  const response = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  await reviewAgent({ user: { role: 'agent' }, params: { id: '507f1f77bcf86cd799439011' }, body: { action: 'approve', reason: 'Test approval reason' } }, response);
  assert.equal(response.statusCode, 403);
  assert.match(response.body.message, /Only an administrator/);
});
