const crypto = require('node:crypto');

const DEFAULT_ALLOWED_ORIGINS = new Set(['https://ofm-nine.vercel.app']);
const PREVIEW_ORIGIN = /^https:\/\/ofm-[a-z0-9-]+-brianlombe88-sudos-projects\.vercel\.app$/i;

function normalizeOrigin(value) {
  try { return new URL(value).origin; } catch { return ''; }
}

function isAllowedOrigin(origin, env = process.env) {
  if (!origin) return true;
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;
  const configured = [...(env.CORS_ORIGINS || '').split(','), env.FRONTEND_URL || '']
    .map(value => normalizeOrigin(value.trim())).filter(Boolean);
  if (DEFAULT_ALLOWED_ORIGINS.has(normalized) || configured.includes(normalized)) return true;
  if (PREVIEW_ORIGIN.test(normalized)) return true;
  return env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized);
}

function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self), payment=()');
  const forwardedProtocol = String(req.headers?.['x-forwarded-proto'] || '').split(',')[0].trim();
  if (req.secure || forwardedProtocol === 'https') res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  const path = String(req.originalUrl || req.url || '');
  if (path.startsWith('/api/auth') || path.startsWith('/api/admin') || path.startsWith('/internal/')) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
  }
  next();
}

function createRateLimiter({ windowMs, max, message = 'Too many requests. Please wait before trying again.', now = Date.now, maxEntries = 50000 }) {
  const buckets = new Map();
  let checksSinceCleanup = 0;
  const middleware = (req, res, next) => {
    const key = String(req.ip || req.socket?.remoteAddress || 'unknown');
    const currentTime = now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= currentTime) {
      bucket = { count: 0, resetAt: currentTime + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    const remaining = Math.max(0, max - bucket.count);
    const resetSeconds = Math.max(1, Math.ceil((bucket.resetAt - currentTime) / 1000));
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(resetSeconds));
    if (bucket.count > max) {
      res.setHeader('Retry-After', String(resetSeconds));
      return res.status(429).json({ message });
    }
    checksSinceCleanup += 1;
    if (checksSinceCleanup >= 250 || buckets.size > maxEntries) {
      checksSinceCleanup = 0;
      for (const [entryKey, entry] of buckets) if (entry.resetAt <= currentTime) buckets.delete(entryKey);
      if (buckets.size > maxEntries) {
        let excess = buckets.size - maxEntries;
        for (const entryKey of buckets.keys()) { buckets.delete(entryKey); if (--excess <= 0) break; }
      }
    }
    next();
  };
  middleware.reset = () => buckets.clear();
  return middleware;
}

function createGatewaySecretGuard({ getSecret = () => process.env.OFM_GATEWAY_SECRET } = {}) {
  return function gatewaySecretGuard(req, res, next) {
    const expected = String(getSecret() || '');
    if (!expected) {
      return res.status(503).json({ message: 'The OFM API gateway is not configured.' });
    }

    const supplied = req.headers?.['x-ofm-gateway-key'];
    if (typeof supplied !== 'string') {
      return res.status(401).json({ message: 'Unauthorised API request.' });
    }

    const expectedBytes = Buffer.from(expected, 'utf8');
    const suppliedBytes = Buffer.from(supplied, 'utf8');
    const matches = expectedBytes.length === suppliedBytes.length &&
      crypto.timingSafeEqual(expectedBytes, suppliedBytes);

    if (!matches) {
      return res.status(401).json({ message: 'Unauthorised API request.' });
    }

    return next();
  };
}

module.exports = {
  isAllowedOrigin,
  securityHeaders,
  createRateLimiter,
  createGatewaySecretGuard
};
