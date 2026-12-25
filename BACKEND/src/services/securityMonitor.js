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
        $set: { lastSeenAt: new Date(), occurrenceCount: attempts },
        $setOnInsert: {}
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

module.exports = { recordFailedLogin, recordAdminRouteProbe };
