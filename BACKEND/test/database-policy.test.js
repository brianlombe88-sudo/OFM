const { test } = require('node:test');
const assert = require('node:assert/strict');
const { isLocalDatabaseFallbackAllowed } = require('../src/services/databasePolicy');

test('local fallback is allowed only when explicitly enabled for development', () => {
  assert.equal(isLocalDatabaseFallbackAllowed({
    NODE_ENV: 'development',
    OFM_ALLOW_LOCAL_DB_FALLBACK: 'true'
  }), true);
});

test('explicit isolated test mode may opt in to local fallback', () => {
  assert.equal(isLocalDatabaseFallbackAllowed({
    NODE_ENV: 'test',
    OFM_ALLOW_LOCAL_DB_FALLBACK: 'true'
  }), true);
});

test('production never permits local or in-memory fallback', () => {
  assert.equal(isLocalDatabaseFallbackAllowed({
    NODE_ENV: 'production',
    OFM_ALLOW_LOCAL_DB_FALLBACK: 'true'
  }), false);
});

test('missing environment marker fails closed', () => {
  assert.equal(isLocalDatabaseFallbackAllowed({
    OFM_ALLOW_LOCAL_DB_FALLBACK: 'true'
  }), false);
});

test('development does not fall back unless the explicit opt-in is present', () => {
  assert.equal(isLocalDatabaseFallbackAllowed({ NODE_ENV: 'development' }), false);
});

test('test mode does not fall back unless the explicit opt-in is present', () => {
  assert.equal(isLocalDatabaseFallbackAllowed({ NODE_ENV: 'test' }), false);
});
