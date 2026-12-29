const test = require('node:test');
const assert = require('node:assert/strict');
const { isAllowedOrigin, securityHeaders, createRateLimiter, createGatewaySecretGuard } = require('../src/middleware/security');

test('CORS allows the public OFM domain and official Vercel previews', () => {
  assert.equal(isAllowedOrigin('https://ofm-nine.vercel.app', { NODE_ENV: 'production' }), true);
  assert.equal(isAllowedOrigin('https://ofm-abc123-brianlombe88-sudos-projects.vercel.app', { NODE_ENV: 'production' }), true);
});

test('CORS allows configured origins and rejects unrelated production origins', () => {
  assert.equal(isAllowedOrigin('https://partner.example', { NODE_ENV: 'production', CORS_ORIGINS: 'https://partner.example' }), true);
  assert.equal(isAllowedOrigin('https://evil.example', { NODE_ENV: 'production' }), false);
  assert.equal(isAllowedOrigin('https://ofm-nine.vercel.app.attacker.example', { NODE_ENV: 'production' }), false);
});

test('CORS allows local development only outside production and non-browser clients', () => {
  assert.equal(isAllowedOrigin('http://localhost:5173', { NODE_ENV: 'development' }), true);
  assert.equal(isAllowedOrigin('http://localhost:5173', { NODE_ENV: 'production' }), false);
  assert.equal(isAllowedOrigin(undefined, { NODE_ENV: 'production' }), true);
});

test('security headers are set and sensitive routes are not cacheable', () => {
  const headers = {};
  const req = { secure: true, headers: {}, originalUrl: '/api/admin/security/audit-logs' };
  const res = { setHeader: (name, value) => { headers[name] = value; } };
  let nextCalled = false;
  securityHeaders(req, res, () => { nextCalled = true; });
  assert.equal(headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(headers['X-Frame-Options'], 'DENY');
  assert.equal(headers['Strict-Transport-Security'], 'max-age=31536000');
  assert.equal(headers['Cache-Control'], 'no-store');
  assert.equal(nextCalled, true);
});

test('rate limiter returns 429 after the request budget and resets after its window', () => {
  let time = 1000;
  const limiter = createRateLimiter({ windowMs: 60000, max: 2, now: () => time });
  const makeResponse = () => ({
    headers: {}, statusCode: 200, body: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  });
  let nextCalls = 0;
  const req = { ip: '203.0.113.10' };
  const first = makeResponse();
  limiter(req, first, () => { nextCalls += 1; });
  const second = makeResponse();
  limiter(req, second, () => { nextCalls += 1; });
  const third = makeResponse();
  limiter(req, third, () => { nextCalls += 1; });
  assert.equal(nextCalls, 2);
  assert.equal(third.statusCode, 429);
  assert.equal(third.headers['Retry-After'], '60');
  assert.equal(third.headers['RateLimit-Remaining'], '0');
  time += 60001;
  const afterWindow = makeResponse();
  limiter(req, afterWindow, () => { nextCalls += 1; });
  assert.equal(afterWindow.statusCode, 200);
  assert.equal(nextCalls, 3);
});


test('gateway secret guard fails closed when no shared secret is configured', () => {
  const guard = createGatewaySecretGuard({ getSecret: () => '' });
  const res = {
    statusCode: 200, body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  let nextCalled = false;
  guard({ headers: {} }, res, () => { nextCalled = true; });
  assert.equal(res.statusCode, 503);
  assert.equal(nextCalled, false);
});

test('gateway secret guard rejects missing and incorrect credentials', () => {
  const guard = createGatewaySecretGuard({ getSecret: () => 'expected-test-secret' });
  const makeResponse = () => ({
    statusCode: 200, body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  });
  const missing = makeResponse();
  guard({ headers: {} }, missing, () => {});
  assert.equal(missing.statusCode, 401);
  const wrong = makeResponse();
  guard({ headers: { 'x-ofm-gateway-key': 'wrong-secret' } }, wrong, () => {});
  assert.equal(wrong.statusCode, 401);
});

test('gateway secret guard accepts only an exact matching private header', () => {
  const guard = createGatewaySecretGuard({ getSecret: () => 'expected-test-secret' });
  const res = {
    statusCode: 200, body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  let nextCalled = false;
  guard({ headers: { 'x-ofm-gateway-key': 'expected-test-secret' } }, res, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, 200);
});
