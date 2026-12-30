const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getJwtSecret } = require('../services/jwtSecret');
const { issueEmailCode, verifyEmailCode } = require('../services/emailVerification');
const { recordEmailVerificationAttempt } = require('../services/securityMonitor');

const publicUser = user => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  isFacilityAgent: Boolean(user.isFacilityAgent),
  defaultCurrency: user.defaultCurrency,
  emailVerified: Boolean(user.emailVerified),
  verificationStatus: user.verificationStatus || 'not_submitted',
  isIdVerified: Boolean(user.isIdVerified)
});

async function verifyEmail(req, res) {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (!email || !/^\d{6}$/.test(code)) return res.status(400).json({ message: 'Enter your email address and six-digit code.' });
    const user = await User.findOne({ email });
    if (!user) {
      await recordEmailVerificationAttempt(req, email, false);
      return res.status(400).json({ message: 'The verification details are invalid or expired.' });
    }
    if (user.emailVerified) return res.status(409).json({ message: 'This email address is already verified. Please sign in.' });

    const result = await verifyEmailCode(user, code);
    if (!result.ok) {
      await recordEmailVerificationAttempt(req, email, false);
      const message = result.reason === 'expired' ? 'That code has expired. Request a new one.' :
        result.reason === 'locked' ? 'Too many incorrect codes. Request a new verification code.' :
        'That code is incorrect. Please check it and try again.';
      return res.status(400).json({ message });
    }

    await recordEmailVerificationAttempt(req, email, true);
    user.emailVerified = true;
    user.emailVerifiedAt = new Date();
    user.isActive = true;
    await user.save();
    const token = jwt.sign({ id: user._id }, getJwtSecret(), { expiresIn: '30d' });
    return res.json({ token, user: publicUser(user), message: 'Email verified successfully.' });
  } catch (error) {
    if (error.code === 'JWT_SECRET_MISSING') return res.status(503).json({ message: 'Authentication service is unavailable.' });
    console.error('Email verification failed', error.message);
    return res.status(500).json({ message: 'Unable to verify this email right now.' });
  }
}

async function resendEmailCode(req, res) {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email) return res.status(400).json({ message: 'Enter your email address.' });
    const user = await User.findOne({ email });
    if (!user || user.emailVerified) {
      return res.json({ message: 'If this account needs verification, a new code will be sent.' });
    }
    await issueEmailCode(user);
    return res.json({ message: 'A new verification code has been sent.' });
  } catch (error) {
    if (error.code === 'EMAIL_OTP_COOLDOWN') return res.status(429).json({ message: error.message });
    if (error.code === 'EMAIL_DELIVERY_NOT_CONFIGURED' || error.code === 'EMAIL_DELIVERY_FAILED') {
      return res.status(503).json({ message: error.message });
    }
    console.error('Email verification resend failed', error.message);
    return res.status(500).json({ message: 'Unable to send a new code right now.' });
  }
}

module.exports = { verifyEmail, resendEmailCode };
