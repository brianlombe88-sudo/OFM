const crypto = require('crypto');
const EmailVerification = require('../models/EmailVerification');

const CODE_LIFETIME_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 60 * 1000;

function codeDigest(userId, code) {
  const pepper = process.env.EMAIL_OTP_SECRET || process.env.JWT_SECRET;
  if (!pepper || pepper.length < 32) throw new Error('EMAIL_OTP_SECRET is not configured securely');
  return crypto.createHmac('sha256', pepper).update(String(userId) + ':' + code).digest('hex');
}

async function sendEmailMessage({ to, subject, html, text }) {
  const googleUrl = process.env.OFM_GOOGLE_MAIL_WEBHOOK_URL;
  const googleSecret = process.env.OFM_GOOGLE_MAIL_WEBHOOK_SECRET;
  if (googleUrl || googleSecret) {
    if (!googleUrl || !googleSecret || googleSecret.length < 32) {
      const error = new Error('Google email delivery is not configured correctly.');
      error.code = 'EMAIL_DELIVERY_NOT_CONFIGURED';
      throw error;
    }
    const response = await fetch(googleUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: googleSecret, to, subject, html, text })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.success !== true) {
      const error = new Error('Google could not send the verification email. Please try again later.');
      error.code = 'EMAIL_DELIVERY_FAILED';
      error.status = response.status;
      throw error;
    }
    return;
  }

  // Optional transactional-email fallback. Google Apps Script + Gmail is the
  // preferred no-subscription setup for OFM's initial launch.
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.OFM_EMAIL_FROM;
  if (!apiKey || !from) {
    const error = new Error('Email verification is not configured yet. Please try again later.');
    error.code = 'EMAIL_DELIVERY_NOT_CONFIGURED';
    throw error;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, html, text })
  });
  if (!response.ok) {
    const error = new Error('The verification email could not be sent. Please try again later.');
    error.code = 'EMAIL_DELIVERY_FAILED';
    error.status = response.status;
    throw error;
  }
}

async function issueEmailCode(user) {
  const now = Date.now();
  const recent = await EmailVerification.findOne({
    user: user._id,
    createdAt: { $gte: new Date(now - RESEND_COOLDOWN_MS) },
    consumedAt: null
  }).sort({ createdAt: -1 });
  if (recent) {
    const error = new Error('Please wait one minute before requesting another code.');
    error.code = 'EMAIL_OTP_COOLDOWN';
    throw error;
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const expiresAt = new Date(now + CODE_LIFETIME_MS);
  await EmailVerification.updateMany(
    { user: user._id, consumedAt: null },
    { $set: { consumedAt: new Date(now) } }
  );
  await EmailVerification.create({
    user: user._id,
    codeHash: codeDigest(user._id, code),
    expiresAt
  });

  const safeName = String(user.name || 'OFM member').replace(/[<>&"]/g, '');
  const html = '<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#20372a"><h2>Verify your OFM email</h2><p>Hello ' + safeName + ',</p><p>Use this six-digit code to verify your email address:</p><p style="font-size:30px;font-weight:700;letter-spacing:8px">' + code + '</p><p>This code expires in five minutes and can only be used once. If you did not request it, you can ignore this email.</p></div>';
  const text = 'Your OFM email verification code is ' + code + '. It expires in five minutes and can only be used once.';
  try {
    await sendEmailMessage({ to: user.email, subject: 'Your OFM verification code', html, text });
  } catch (error) {
    await EmailVerification.updateMany({ user: user._id, consumedAt: null }, { $set: { consumedAt: new Date() } });
    throw error;
  }
}

async function verifyEmailCode(user, suppliedCode) {
  if (!/^\d{6}$/.test(String(suppliedCode || ''))) return { ok: false, reason: 'invalid' };
  const record = await EmailVerification.findOne({
    user: user._id,
    consumedAt: null,
    expiresAt: { $gt: new Date() }
  }).sort({ createdAt: -1 });
  if (!record) return { ok: false, reason: 'expired' };
  if (record.attempts >= MAX_ATTEMPTS) {
    record.consumedAt = new Date();
    await record.save();
    return { ok: false, reason: 'locked' };
  }
  const expected = Buffer.from(record.codeHash, 'hex');
  const actual = Buffer.from(codeDigest(user._id, String(suppliedCode)), 'hex');
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    record.attempts += 1;
    if (record.attempts >= MAX_ATTEMPTS) record.consumedAt = new Date();
    await record.save();
    return { ok: false, reason: record.attempts >= MAX_ATTEMPTS ? 'locked' : 'invalid' };
  }
  record.consumedAt = new Date();
  await record.save();
  return { ok: true };
}

module.exports = { issueEmailCode, verifyEmailCode, sendEmailMessage };
