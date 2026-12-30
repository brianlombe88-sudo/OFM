const express = require('express');

const router = express.Router();

// Test service only: one fixed GET request to the production metadata endpoint.
// The caller cannot choose a URL, path, HTTP method, or request body.
router.get('/bootstrap', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.set('Pragma', 'no-cache');

  if (process.env.OFM_PRODUCTION_READ_ENABLED !== 'true') {
    return res.status(503).json({ message: 'Production read access is disconnected.' });
  }

  const secret = String(process.env.OFM_PRODUCTION_READ_SECRET || '');
  const baseUrl = String(process.env.OFM_PRODUCTION_READ_URL || '');
  if (secret.length < 32 || !baseUrl) {
    return res.status(503).json({ message: 'The production read connection is not configured.' });
  }

  let endpoint;
  try {
    const base = new URL(baseUrl);
    if (base.protocol !== 'https:' || base.username || base.password) throw new Error('Invalid base URL');
    endpoint = new URL('/internal/testing/bootstrap', base).toString();
  } catch {
    return res.status(503).json({ message: 'The production read connection is not configured safely.' });
  }

  try {
    const upstream = await fetch(endpoint, {
      method: 'GET',
      headers: { 'x-ofm-testing-read-key': secret, accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
      redirect: 'error'
    });
    if (!upstream.ok) {
      return res.status(upstream.status === 401 || upstream.status === 503 ? upstream.status : 502)
        .json({ message: 'Production metadata could not be read.' });
    }

    const data = await upstream.json();
    const allowedRoles = ['admin', 'farmer', 'buyer', 'marketeer', 'transporter'];
    if (data?.schemaVersion !== 'ofm-role-metadata-v1' ||
        data?.source !== 'production' || data?.readOnly !== true ||
        !Array.isArray(data.roles) || !data.roles.every(role => allowedRoles.includes(role)) ||
        !data.counts || typeof data.counts !== 'object') {
      return res.status(502).json({ message: 'Production returned an unexpected metadata format.' });
    }

    const counts = {};
    for (const role of allowedRoles) {
      const entry = data.counts[role];
      if (!entry || !Number.isSafeInteger(entry.active) || !Number.isSafeInteger(entry.inactive) ||
          entry.active < 0 || entry.inactive < 0) {
        return res.status(502).json({ message: 'Production returned invalid role metadata.' });
      }
      counts[role] = { active: entry.active, inactive: entry.inactive };
    }
    const agents = data.counts.facilityAgents;
    if (!agents || !Number.isSafeInteger(agents.active) || !Number.isSafeInteger(agents.inactive) ||
        agents.active < 0 || agents.inactive < 0) {
      return res.status(502).json({ message: 'Production returned invalid facility-agent metadata.' });
    }
    counts.facilityAgents = { active: agents.active, inactive: agents.inactive };

    return res.json({
      schemaVersion: data.schemaVersion,
      source: 'production',
      readOnly: true,
      roles: allowedRoles,
      counts
    });
  } catch (error) {
    console.error('Production read bridge request failed:', error.message);
    return res.status(502).json({ message: 'Production metadata is temporarily unavailable.' });
  }
});

module.exports = router;
