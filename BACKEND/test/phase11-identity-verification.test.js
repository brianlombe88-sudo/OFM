const test = require('node:test');
const assert = require('node:assert/strict');
const IdentityDocument = require('../src/models/IdentityDocument');
const { encryptDocument, decryptDocument } = require('../src/services/identityDocumentVault');
const { requireIdentityVerification } = require('../src/middleware/auth');

test('identity documents keep encrypted payload fields private by default', () => {
  assert.equal(IdentityDocument.schema.path('encryptedData').options.select, false);
  assert.equal(IdentityDocument.schema.path('iv').options.select, false);
  assert.equal(IdentityDocument.schema.path('authTag').options.select, false);
  assert.equal(IdentityDocument.schema.path('retentionExpiresAt').options.default, null);
});

test('identity document vault encrypts and decrypts content using AES-256-GCM', () => {
  const previous = process.env.OFM_IDENTITY_ENCRYPTION_KEY;
  process.env.OFM_IDENTITY_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
  try {
    const original = Buffer.from('private test identity document');
    const encrypted = encryptDocument(original);
    assert.notDeepEqual(encrypted.encryptedData, original);
    assert.deepEqual(decryptDocument(encrypted), original);
  } finally {
    if (previous === undefined) delete process.env.OFM_IDENTITY_ENCRYPTION_KEY;
    else process.env.OFM_IDENTITY_ENCRYPTION_KEY = previous;
  }
});

test('identity vault fails closed when its dedicated encryption key is absent', () => {
  const previous = process.env.OFM_IDENTITY_ENCRYPTION_KEY;
  delete process.env.OFM_IDENTITY_ENCRYPTION_KEY;
  try {
    assert.throws(() => encryptDocument(Buffer.from('private')), error => error.code === 'IDENTITY_STORAGE_NOT_CONFIGURED');
  } finally {
    if (previous !== undefined) process.env.OFM_IDENTITY_ENCRYPTION_KEY = previous;
  }
});

test('seller and transporter actions require administrator-approved identity', () => {
  let nextCalls = 0;
  let statusCode = 0;
  let responseBody;
  const res = { status(code) { statusCode = code; return this; }, json(body) { responseBody = body; return this; } };
  requireIdentityVerification({ user: { role: 'farmer', isIdVerified: false, verificationStatus: 'pending' } }, res, () => { nextCalls += 1; });
  assert.equal(statusCode, 403);
  assert.equal(responseBody.code, 'IDENTITY_VERIFICATION_REQUIRED');
  assert.equal(nextCalls, 0);

  requireIdentityVerification({ user: { role: 'transporter', isIdVerified: true, verificationStatus: 'approved' } }, res, () => { nextCalls += 1; });
  assert.equal(nextCalls, 1);
});

test('buyers are not blocked by seller identity verification requirements', () => {
  let nextCalled = false;
  requireIdentityVerification({ user: { role: 'buyer', isIdVerified: false } }, {}, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
});
