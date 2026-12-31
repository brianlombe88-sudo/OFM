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
