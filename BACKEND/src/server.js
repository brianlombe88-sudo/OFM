const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

const {
  isAllowedOrigin,
  securityHeaders,
  createRateLimiter,
  createGatewaySecretGuard
} = require('./middleware/security');
const { isLocalDatabaseFallbackAllowed } = require('./services/databasePolicy');

if (!process.env.JWT_SECRET) {
  console.error('❌ JWT_SECRET is not configured');
  process.exit(1);
}

const fallbackLocalMongoUri = 'mongodb://localhost:27017/farmmarket';

async function connectDatabase() {
  const configuredUri = process.env.MONGODB_URI;

  try {
    if (!configuredUri) throw new Error('MONGODB_URI is not configured');
    await mongoose.connect(configuredUri, { serverSelectionTimeoutMS: 5000 });
    console.log('✅ MongoDB connected; database:', mongoose.connection.name);
  } catch (error) {
    if (!isLocalDatabaseFallbackAllowed(process.env)) {
      console.error('❌ MongoDB connection failed; refusing local or in-memory fallback:', error.message);
      process.exit(1);
      return;
    }

    console.warn('⚠️ Explicit local-development fallback enabled; configured MongoDB is unavailable:', error.message);

    try {
      await mongoose.connect(fallbackLocalMongoUri, { serverSelectionTimeoutMS: 3000 });
      console.log('✅ Local MongoDB connected; database:', mongoose.connection.name);
    } catch (localError) {
      console.warn('⚠️ Local MongoDB is unavailable, starting an in-memory database:', localError.message);

      try {
        const { MongoMemoryServer } = require('mongodb-memory-server');
        const memoryServer = await MongoMemoryServer.create();
        await mongoose.connect(memoryServer.getUri());
        console.log('✅ In-memory MongoDB connected; database:', mongoose.connection.name);
      } catch (memoryError) {
        console.error('❌ MongoDB error:', memoryError.message);
        process.exit(1);
      }
    }
  }
}

// Per-process limits are a first defensive layer. Add a shared store/WAF layer
// before horizontal scaling because this in-memory counter is instance-local.
const apiRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 1200,
  message: 'Too many requests from this network. Please wait and try again.'
});
const loginRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many sign-in attempts. Please wait 15 minutes before trying again.'
});
const registrationRateLimit = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: 'Too many account creation attempts. Please try again later.'
});
const ownerSetupRateLimit = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: 'Private account setup is temporarily locked. Please try again later.'
});

// Middleware
app.use(securityHeaders);
app.use(cors({
  origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
  methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204,
  maxAge: 600
}));
// Only the Vercel edge gateway may reach marketplace API routes. Public / and /health stay available.
// Production exposes only an authenticated, read-only aggregate metadata endpoint.
app.use('/internal/testing', require('./routes/testingReadBridge'));

// Only the Vercel edge gateway may reach API routes. The testing bridge proxy
// sits behind the same gateway guard and is available only through /api.
app.use('/api', createGatewaySecretGuard());
app.use('/api/internal/production', require('./routes/productionReadBridge'));
app.use('/api', apiRateLimit);
app.use('/api/auth/login', loginRateLimit);
app.use('/api/auth/register', registrationRateLimit);
app.use('/api/auth/owner-setup', ownerSetupRateLimit);
// Product photos are compressed in the browser and stored with the product.
app.use(express.json({ limit: '8mb' }));

// Monitor high-volume mutations across authenticated and public marketplace APIs.
const { recordMutationActivity } = require('./services/securityMonitor');
app.use('/api', (req, res, next) => { recordMutationActivity(req); next(); });

// Public community counts (active accounts only)
app.get('/api/community/stats', async (req, res) => {
  try {
    const User = require('./models/User');
    const [farmers, marketeers, buyers, transporters] = await Promise.all([
      User.countDocuments({ role: 'farmer', isActive: true }),
      User.countDocuments({ role: 'marketeer', isActive: true }),
      User.countDocuments({ role: 'buyer', isActive: true }),
      User.countDocuments({ role: 'transporter', isActive: true })
    ]);
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ stats: { farmers, marketeers, buyers, transporters } });
  } catch (error) {
    res.status(500).json({ message: 'Community statistics are temporarily unavailable.' });
  }
});

// Routes
app.get('/', (req, res) => {
  res.json({ message: '🌾 OFM API is running', version: '1.0.0' });
});

app.get('/health', (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ status: 'not_ready' });
  }
  return res.json({ status: 'ok', service: 'ofm-backend', version: '1.0.0' });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/market-prices', require('./routes/marketPrices'));
app.use('/api/offers', require('./routes/offers'));
app.use('/api/storage', require('./routes/storage'));
app.use('/api/cart', require('./routes/cart'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/delivery', require('./routes/delivery'));
app.use('/api/review', require('./routes/review'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/admin/security', require('./routes/adminSecurity'));
app.use('/api/users', require('./routes/users'));
app.use('/api/analytics', require('./routes/analytics'));

// ==================== START SERVER ====================

const PORT = process.env.PORT || 5000;
connectDatabase().then(() => {
  if (mongoose.connection.readyState !== 1) {
    console.error('❌ Database is not ready; refusing to start HTTP server');
    process.exit(1);
    return;
  }
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server running on 0.0.0.0:${PORT}`);
  });
});
