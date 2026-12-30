const crypto = require('crypto');
const SecurityAlert = require('../models/SecurityAlert');
const SecurityEvent = require('../models/SecurityEvent');

const fingerprint = value => crypto.createHash('sha256').update(String(value || 'unknown')).digest('hex');

async function recordFailedLogin(req, email) {
  try {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const key = fingerprint(`${ip}:${normalizedEmail}`);
    const cutoff = new Date(Date.now() - 15 * 60 * 1000);
    await SecurityEvent.create({
      type: 'failed_login',
      fingerprint: key,
      metadata: { ip, userAgent: String(req.get('user-agent') || '').slice(0, 300), identifierHash: fingerprint(normalizedEmail) }
    });
    const attempts = await SecurityEvent.countDocuments({ type: 'failed_login', fingerprint: key, occurredAt: { $gte: cutoff } });
    if (attempts < 5) return;

    const existing = await SecurityAlert.findOne({
      fingerprint: key,
      type: 'repeated_failed_logins',
      status: { $ne: 'resolved' },
      lastSeenAt: { $gte: cutoff }
    });
    if (existing) {
      await SecurityAlert.updateOne({ _id: existing._id }, {
        $set: { lastSeenAt: new Date(), occurrenceCount: attempts }
      });
      return;
    }
    await SecurityAlert.create({
      type: 'repeated_failed_logins',
      severity: 'high',
      title: 'Repeated failed sign-in attempts',
      message: 'Five or more failed sign-in attempts were detected for the same network and account identifier within 15 minutes.',
      fingerprint: key,
      occurrenceCount: attempts,
      metadata: { ip, userAgent: String(req.get('user-agent') || '').slice(0, 300), identifierHash: fingerprint(normalizedEmail) }
    });
  } catch (error) {
    console.error('Security event recording failed', error.message);
  }
}

async function recordSuccessfulLogin(req, user) {
  try {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const userAgent = String(req.get('user-agent') || '').slice(0, 300);
    const deviceKey = fingerprint(`${ip}:${userAgent}`);
    const priorLogin = await SecurityEvent.findOne({ type: 'successful_login', 'metadata.userId': String(user._id) });
    const knownDevice = await SecurityEvent.exists({ type: 'successful_login', fingerprint: deviceKey, 'metadata.userId': String(user._id) });
    await SecurityEvent.create({
      type: 'successful_login',
      fingerprint: deviceKey,
      metadata: { userId: String(user._id), ip, userAgent }
    });
    if (priorLogin && !knownDevice) {
      const alertKey = fingerprint(`new-login-environment:${user._id}:${deviceKey}`);
      await SecurityAlert.findOneAndUpdate(
        { fingerprint: alertKey, status: { $ne: 'resolved' } },
        {
          $setOnInsert: {
            type: 'new_login_environment',
            severity: 'medium',
            title: 'Sign-in from a new device or network',
            message: 'This account signed in from an environment not seen in its recent sign-in history. This can be normal; investigate only if the user does not recognise it.',
            fingerprint: alertKey,
            user: user._id,
            metadata: { ip, userAgent }
          },
          $set: { lastSeenAt: new Date() },
          $inc: { occurrenceCount: 1 }
        },
        { upsert: true, new: true }
      );
    }
  } catch (error) {
    console.error('Successful login monitoring failed', error.message);
  }
}


async function recordEmailVerificationAttempt(req, email, success) {
  try {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const key = fingerprint('email-verification:' + ip + ':' + normalizedEmail);
    const userAgent = String(req.get('user-agent') || '').slice(0, 300);
    await SecurityEvent.create({
      type: success ? 'email_verification_success' : 'failed_email_verification',
      fingerprint: key,
      metadata: { ip, userAgent, identifierHash: fingerprint(normalizedEmail) }
    });
    if (success) return;
    const cutoff = new Date(Date.now() - 15 * 60 * 1000);
    const attempts = await SecurityEvent.countDocuments({
      type: 'failed_email_verification',
      fingerprint: key,
      occurredAt: { $gte: cutoff }
    });
    if (attempts < 5) return;
    const alertKey = fingerprint('repeated-email-verification-failures:' + key);
    await SecurityAlert.findOneAndUpdate(
      { fingerprint: alertKey, status: { $ne: 'resolved' } },
      {
        $setOnInsert: {
          type: 'repeated_email_verification_failures',
          severity: 'high',
          title: 'Repeated email verification failures',
          message: 'Five or more incorrect or expired email verification attempts were recorded for the same network and email identifier within 15 minutes.',
          fingerprint: alertKey,
          metadata: { ip, userAgent, identifierHash: fingerprint(normalizedEmail) }
        },
        $set: { lastSeenAt: new Date() },
        $inc: { occurrenceCount: 1 }
      },
      { upsert: true, new: true }
    );
  } catch (error) {
    console.error('Email verification monitoring failed', error.message);
  }
}

async function recordMutationActivity(req) {
  try {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return;
    const path = String(req.originalUrl || '').split('?')[0];
    if (path === '/api/auth/login' || path === '/api/auth/register' || path === '/api/auth/owner-setup' || path === '/api/analytics/event' || (path.startsWith('/api/notifications/') && path.endsWith('/read'))) return;
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const userAgent = String(req.get('user-agent') || '').slice(0, 300);
    const key = fingerprint(`${ip}:${userAgent}`);
    const now = new Date();
    const cutoff = new Date(now.getTime() - 5 * 60 * 1000);
    await SecurityEvent.create({ type: 'api_mutation', fingerprint: key, metadata: { ip, userAgent, method: req.method, path: path.slice(0, 200) } });
    const count = await SecurityEvent.countDocuments({ type: 'api_mutation', fingerprint: key, occurredAt: { $gte: cutoff } });
    if (count < 100) return;
    const alertKey = fingerprint(`high-volume-mutations:${key}`);
    await SecurityAlert.findOneAndUpdate(
      { fingerprint: alertKey, status: { $ne: 'resolved' } },
      {
        $setOnInsert: {
          type: 'high_volume_mutations',
          severity: 'high',
          title: 'Unusually high marketplace activity',
          message: 'A high volume of account or marketplace changes came from the same device and network in a short period. Review the activity; shared networks and legitimate bulk work can also cause this signal.',
          fingerprint: alertKey,
          metadata: { ip, userAgent }
        },
        $set: { lastSeenAt: now },
        $inc: { occurrenceCount: 1 }
      },
      { upsert: true, new: true }
    );
  } catch (error) {
    console.error('Mutation activity monitoring failed', error.message);
  }
}

async function recordAdminRouteProbe(req) {
  try {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = fingerprint(`admin-route-probe:${ip}`);
    await SecurityAlert.findOneAndUpdate(
      { fingerprint: key, type: 'unauthorized_admin_access', status: { $ne: 'resolved' } },
      {
        $setOnInsert: {
          type: 'unauthorized_admin_access',
          severity: 'medium',
          title: 'Unauthorised admin route access',
          message: 'A signed-in account without admin privileges attempted to access an admin-only action.',
          fingerprint: key,
          metadata: { ip, userAgent: String(req.get('user-agent') || '').slice(0, 300), path: String(req.originalUrl || '').slice(0, 200) }
        },
        $set: { lastSeenAt: new Date() },
        $inc: { occurrenceCount: 1 }
      },
      { upsert: true, new: true }
    );
  } catch (error) {
    console.error('Security event recording failed', error.message);
  }
}

module.exports = { recordFailedLogin, recordSuccessfulLogin, recordEmailVerificationAttempt, recordMutationActivity, recordAdminRouteProbe };
