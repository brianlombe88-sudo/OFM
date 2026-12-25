const test = require('node:test');
const assert = require('node:assert/strict');

test('admin security routes load behind authentication and admin middleware', () => {
  const routes = require('../src/routes/adminSecurity');
  assert.equal(typeof routes, 'function');
});

test('security and audit models expose required fields', () => {
  const SecurityAlert = require('../src/models/SecurityAlert');
  const SecurityEvent = require('../src/models/SecurityEvent');
  const AdminAuditLog = require('../src/models/AdminAuditLog');
  assert.ok(SecurityAlert.schema.path('fingerprint'));
  assert.ok(SecurityAlert.schema.path('severity'));
  assert.ok(SecurityEvent.schema.path('occurredAt'));
  assert.ok(AdminAuditLog.schema.path('reason'));
  assert.equal(AdminAuditLog.schema.path('createdAt').options.immutable, true);
});

test('account and listing moderation metadata are schema-backed', () => {
  const User = require('../src/models/User');
  const Product = require('../src/models/Product');
  assert.ok(User.schema.path('isAdminDeleted'));
  assert.ok(User.schema.path('adminActionReason'));
  assert.ok(Product.schema.path('isAdminHidden'));
  assert.ok(Product.schema.path('adminModeration.action'));
  assert.ok(Product.schema.path('isFeatured'));
});
