const test = require('node:test');
const assert = require('node:assert/strict');
const EmailVerification = require('../src/models/EmailVerification');
const User = require('../src/models/User');
const { issueEmailCode, verifyEmailCode } = require('../src/services/emailVerification');

test('new accounts have email and identity verification fields that default to unverified', () => {
  const user = new User({ name: 'Test User', email: 'test@example.com', phone: '0970000000', password: 'password123' });
  assert.equal(user.emailVerified, false);
  assert.equal(user.verificationStatus, 'not_submitted');
  assert.equal(user.isIdVerified, false);
  assert.equal(user.isFarmVerified, false);
});

test('email verification records store a hash rather than the six-digit code', () => {
  assert.ok(EmailVerification.schema.path('codeHash'));
  assert.equal(EmailVerification.schema.path('code'), undefined);
  assert.equal(EmailVerification.schema.path('expiresAt').options.expires, 0);
});

test('email verification service fails closed when email delivery is not configured', async () => {
  const oldKey = process.env.RESEND_API_KEY;
  const oldFrom = process.env.OFM_EMAIL_FROM;
  const oldSecret = process.env.EMAIL_OTP_SECRET;
  const oldGoogleUrl = process.env.OFM_GOOGLE_MAIL_WEBHOOK_URL;
  const oldGoogleSecret = process.env.OFM_GOOGLE_MAIL_WEBHOOK_SECRET;
  delete process.env.RESEND_API_KEY;
  delete process.env.OFM_EMAIL_FROM;
  delete process.env.OFM_GOOGLE_MAIL_WEBHOOK_URL;
  delete process.env.OFM_GOOGLE_MAIL_WEBHOOK_SECRET;
  process.env.EMAIL_OTP_SECRET = 'test-only-secret-with-at-least-32-characters';
  const originalCreate = EmailVerification.create;
  const originalFindOne = EmailVerification.findOne;
  const originalUpdateMany = EmailVerification.updateMany;
  try {
    EmailVerification.findOne = () => ({ sort: async () => null });
    EmailVerification.updateMany = async () => ({ modifiedCount: 0 });
    EmailVerification.create = async () => ({});
    await assert.rejects(
      issueEmailCode({ _id: '507f1f77bcf86cd799439011', name: 'Test', email: 'test@example.com' }),
      error => error.code === 'EMAIL_DELIVERY_NOT_CONFIGURED'
    );
  } finally {
    EmailVerification.create = originalCreate;
    EmailVerification.findOne = originalFindOne;
    EmailVerification.updateMany = originalUpdateMany;
    if (oldKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = oldKey;
    if (oldFrom === undefined) delete process.env.OFM_EMAIL_FROM; else process.env.OFM_EMAIL_FROM = oldFrom;
    if (oldSecret === undefined) delete process.env.EMAIL_OTP_SECRET; else process.env.EMAIL_OTP_SECRET = oldSecret;
    if (oldGoogleUrl === undefined) delete process.env.OFM_GOOGLE_MAIL_WEBHOOK_URL; else process.env.OFM_GOOGLE_MAIL_WEBHOOK_URL = oldGoogleUrl;
    if (oldGoogleSecret === undefined) delete process.env.OFM_GOOGLE_MAIL_WEBHOOK_SECRET; else process.env.OFM_GOOGLE_MAIL_WEBHOOK_SECRET = oldGoogleSecret;
  }
});
