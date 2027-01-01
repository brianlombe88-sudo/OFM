const LOCAL_ENVIRONMENTS = new Set(['development', 'test']);

function isLocalDatabaseFallbackAllowed(env = process.env) {
  const nodeEnvironment = String(env.NODE_ENV || '').trim().toLowerCase();
  return env.OFM_ALLOW_LOCAL_DB_FALLBACK === 'true' &&
    LOCAL_ENVIRONMENTS.has(nodeEnvironment);
}

module.exports = { isLocalDatabaseFallbackAllowed };
