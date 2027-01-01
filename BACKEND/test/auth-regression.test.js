const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo;
let previousJwtSecret;
let User;
let login;

before(async () => {
  previousJwtSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'ofm-regression-test-secret-only-not-for-production';
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  User = require('../src/models/User');
  ({ login } = require('../src/controllers/authController'));
});

after(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
  if (previousJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = previousJwtSecret;
});

async function resetDatabase() {
  for (const name of Object.keys(mongoose.connection.collections)) {
    await mongoose.connection.collections[name].deleteMany({});
  }
}

function makeRequest(email, password) {
  return {
    body: { email, password },
    ip: '127.0.0.1',
    socket: { remoteAddress: '127.0.0.1' },
    get: () => 'OFM regression test'
  };
}

function makeResponse() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

async function insertLegacyAccount({ email, role, password }) {
  const passwordHash = await bcrypt.hash(password, 4);
  await User.collection.insertOne({
    name: 'Existing OFM account',
    email,
    phone: '0970000000',
    password: passwordHash,
    role,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date()
  });
}

test('existing administrator account can still authenticate after additive feature changes', async () => {
  await resetDatabase();
  await insertLegacyAccount({
    email: 'admin-regression@ofm.test',
    role: 'admin',
    password: 'TestPassword-123!'
  });

  const response = makeResponse();
  await login(makeRequest('admin-regression@ofm.test', 'TestPassword-123!'), response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.user.role, 'admin');
  assert.equal(typeof response.body.token, 'string');
  assert.ok(response.body.token.length > 20);
});

test('existing buyer, farmer, marketeer and transporter accounts remain valid login roles', async () => {
  await resetDatabase();
  const roles = ['buyer', 'farmer', 'marketeer', 'transporter'];

  for (const role of roles) {
    const email = role + '@ofm.test';
    const password = 'TestPassword-123!';
    await insertLegacyAccount({ email, role, password });

    const response = makeResponse();
    await login(makeRequest(email, password), response);

    assert.equal(response.statusCode, 200, role + ' login should succeed');
    assert.equal(response.body.user.role, role);
    assert.equal(typeof response.body.token, 'string');
  }
});

test('legacy user records without later feature fields are not rejected at login', async () => {
  await resetDatabase();
  await insertLegacyAccount({
    email: 'legacy-buyer@ofm.test',
    role: 'buyer',
    password: 'TestPassword-123!'
  });

  const stored = await User.collection.findOne({ email: 'legacy-buyer@ofm.test' });
  assert.equal(Object.hasOwn(stored, 'agentStatus'), false);
  assert.equal(Object.hasOwn(stored, 'verification'), false);

  const response = makeResponse();
  await login(makeRequest('legacy-buyer@ofm.test', 'TestPassword-123!'), response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.user.role, 'buyer');
});
