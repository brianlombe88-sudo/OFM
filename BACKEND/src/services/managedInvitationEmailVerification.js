const crypto = require('crypto');
const ManagedInvitationEmailVerification = require('../models/ManagedInvitationEmailVerification');
const { sendEmailMessage } = require('./emailDelivery');

const CODE_LIFETIME_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

function codeDigest(invitationId, email, code) {
  const pepper = process.env.EMAIL_OTP_SECRET || process.env.JWT_SECRET;
  if (!pepper || pepper.length < 32) {
    const error = new Error('Email verification is not configured securely.');
    error.code = 'EMAIL_DELIVERY_NOT_CONFIGURED';
    throw error;
  }
  return crypto.createHmac('sha256', pepper)
    .update(String(invitationId) + ':' + email + ':' + code).digest('hex');
}

async function issueManagedInvitationCode(invitation, email, name) {
  const now = Date.now();
  const recent = await ManagedInvitationEmailVerification.findOne({
    invitation: invitation._id, email, usedAt: null, verifiedAt: null,
    createdAt: { $gte: new Date(now - RESEND_COOLDOWN_MS) }
  }).sort({ createdAt: -1 });
  if (recent) {
    const error = new Error('Please wait one minute before requesting another code.');
    error.code = 'EMAIL_OTP_COOLDOWN';
    throw error;
  }

  const code = String(crypto.randomInt(100000, 1000000));
  await ManagedInvitationEmailVerification.updateMany(
    { invitation: invitation._id, email, usedAt: null },
    { $set: { usedAt: new Date(now) } }
  );
  const record = await ManagedInvitationEmailVerification.create({
    invitation: invitation._id,
    email,
    codeHash: codeDigest(invitation._id, email, code),
    expiresAt: new Date(now + CODE_LIFETIME_MS)
  });

  const safeName = String(name || 'OFM applicant').replace(/[<>&"]/g, '');
  const html = '<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#20372a"><h2>Verify your OFM invitation email</h2><p>Hello ' + safeName + ',</p><p>Use this six-digit code to verify the email address for your OFM application:</p><p style="font-size:30px;font-weight:700;letter-spacing:8px">' + code + '</p><p>This code expires in five minutes and can only be used once. Email verification does not activate your account. An OFM administrator must still approve your application.</p></div>';
  const text = 'Your OFM invitation email verification code is ' + code + '. It expires in five minutes and can only be used once. Email verification does not activate your account; administrator approval is still required.';
  try {
    await sendEmailMessage({ to: email, subject: 'Verify your OFM invitation email', html, text });
  } catch (error) {
    await ManagedInvitationEmailVerification.updateOne(
      { _id: record._id, usedAt: null }, { $set: { usedAt: new Date() } }
    );
    throw error;
  }
}

async function verifyManagedInvitationCode(invitation, email, suppliedCode) {
  if (!/^\d{6}$/.test(String(suppliedCode || ''))) return { ok: false, reason: 'invalid' };
  const record = await ManagedInvitationEmailVerification.findOne({
    invitation: invitation._id, email, usedAt: null, expiresAt: { $gt: new Date() }
  }).sort({ createdAt: -1 });
  if (!record) return { ok: false, reason: 'expired' };
  if (record.verifiedAt) return { ok: true, alreadyVerified: true };
  if (record.attempts >= MAX_ATTEMPTS) {
    record.usedAt = new Date();
    await record.save();
    return { ok: false, reason: 'locked' };
  }

  const expected = Buffer.from(record.codeHash, 'hex');
  const actual = Buffer.from(codeDigest(invitation._id, email, String(suppliedCode)), 'hex');
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    record.attempts += 1;
    if (record.attempts >= MAX_ATTEMPTS) record.usedAt = new Date();
    await record.save();
    return { ok: false, reason: record.attempts >= MAX_ATTEMPTS ? 'locked' : 'invalid' };
  }

  record.verifiedAt = new Date();
  await record.save();
  return { ok: true };
}

module.exports = { issueManagedInvitationCode, verifyManagedInvitationCode };
