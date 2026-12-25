const crypto = require('crypto');
const SecurityAlert = require('../models/SecurityAlert');

const fingerprint = value => crypto.createHash('sha256').update(String(value || 'unknown')).digest('hex');

async function recordFailedLogin(req, email) {
  try {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = fingerprint(`${ip}:${String(email || '').trim().toLowerCase()}`);
    const cutoff = new Date(Date.now() - 15 * 60 * 1000);
    const recent = await SecurityAlert.findOne({
      fingerprint: key,
      type: 'repeated_failed_logins',
      lastSeenAt: { $gte: cutoff },
      status: { $ne: 'resolved' }
    });
    if (recent) {
      await SecurityAlert.updateOne({ _id: recent._id }, {
        $inc: { occurrenceCount: 1 },
        $set: { lastSeenAt: new Date(), message: 'Repeated failed sign-in attempts were detected for the same network and account identifier.' }
      });
      return;
    }

    // Create an alert only after repeated attempts; a single typo is not suspicious.
    const prior = await SecurityAlert.findOne({ fingerprint: key, type: 'repeated_failed_logins', lastSeenAt: { $gte: cutoff } });
    if (!prior) {
      await SecurityAlert.create({
        type: 'repeated_failed_logins',
        severity: 'high',
        title: 'Repeated failed sign-in attempts',
        message: 'Five or more failed sign-in attempts were detected for the same network and account identifier within a short period.',
        fingerprint: key,
        occurrenceCount: 5,
        metadata: { ip, userAgent: String(req.get('user-agent') || '').slice(0, 300), identifierHash: fingerprint(String(email || '').trim().toLowerCase()) }
      });
    }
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
