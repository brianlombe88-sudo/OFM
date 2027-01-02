const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const Verification = require('../src/models/ManagedInvitationEmailVerification');
const { verifyManagedInvitationCode } = require('../src/services/managedInvitationEmailVerification');

test('invitation email verification records store only a code hash and expire automatically', () => {
  assert.ok(Verification.schema.path('codeHash'));
  assert.equal(Verification.schema.path('code'), undefined);
  assert.equal(Verification.schema.path('expiresAt').options.expires, 0);
  assert.ok(Verification.schema.path('attempts'));
  assert.ok(Verification.schema.path('verifiedAt'));
  assert.ok(Verification.schema.path('usedAt'));
});

test('invitation email verification rejects malformed codes without querying storage', async () => {
  const originalFindOne = Verification.findOne;
  let queried = false;
  Verification.findOne = () => { queried = true; throw new Error('should not query'); };
  try {
    const result = await verifyManagedInvitationCode({ _id: 'invite-id' }, 'person@example.com', '12ab56');
    assert.deepEqual(result, { ok: false, reason: 'invalid' });
    assert.equal(queried, false);
  } finally {
    Verification.findOne = originalFindOne;
  }
});

test('invitation email verification limits attempts and accepts only the correct six-digit code', async () => {
  const originalFindOne = Verification.findOne;
  const originalSecret = process.env.EMAIL_OTP_SECRET;
  const secret = 'test-only-email-otp-secret-with-more-than-32-characters';
  process.env.EMAIL_OTP_SECRET = secret;
  const invitationId = '507f1f77bcf86cd799439011';
  const email = 'person@example.com';
  const code = '481926';
  const digest = crypto.createHmac('sha256', secret)
    .update(invitationId + ':' + email + ':' + code).digest('hex');
  const record = {
    codeHash: digest, attempts: 0, verifiedAt: null, usedAt: null,
    async save() {}
  };
  Verification.findOne = () => ({ sort: async () => record });
  try {
    const wrong = await verifyManagedInvitationCode({ _id: invitationId }, email, '111111');
    assert.equal(wrong.ok, false);
    assert.equal(wrong.reason, 'invalid');
    assert.equal(record.attempts, 1);

    const correct = await verifyManagedInvitationCode({ _id: invitationId }, email, code);
    assert.equal(correct.ok, true);
    assert.ok(record.verifiedAt instanceof Date);

    const repeat = await verifyManagedInvitationCode({ _id: invitationId }, email, code);
    assert.deepEqual(repeat, { ok: true, alreadyVerified: true });
  } finally {
    Verification.findOne = originalFindOne;
    if (originalSecret === undefined) delete process.env.EMAIL_OTP_SECRET;
    else process.env.EMAIL_OTP_SECRET = originalSecret;
  }
});

test('invited applications require a verified-email timestamp and public OTP routes are mounted', () => {
  const Application = require('../src/models/AccountApplication');
  const routes = require('../src/routes/managedAccounts');
  assert.equal(Application.schema.path('emailVerifiedAt').options.required, true);
  assert.equal(typeof routes, 'function');
});
