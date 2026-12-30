const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../src/models/User');
const StorageFacility = require('../src/models/StorageFacility');
const AdminAuditLog = require('../src/models/AdminAuditLog');
const { createFacility, updateFacility } = require('../src/controllers/storageController');

let mongo;
let admin;

function response() {
  return {
    statusCode: 200,
    body: null,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    set(name, value) { this.headers[name] = value; return this; }
  };
}

const facilityBody = overrides => ({
  name: 'Central Market Produce Store',
  marketName: 'Central Market',
  province: 'Lusaka',
  district: 'Lusaka',
  town: 'Lusaka',
  address: 'Market storage block A',
  capacity: 2500,
  capacityUnit: 'kg',
  ...overrides
});

test('administrator storage facility governance', async t => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  admin = await User.create({
    name: 'Storage Admin', email: 'storage-admin@example.test',
    phone: '260970100000', password: 'StrongAdminPassword123!',
    role: 'admin', isActive: true
  });

  const farmer = await User.create({
    name: 'Regular Farmer', email: 'regular-farmer@example.test',
    phone: '260970100001', password: 'StrongPassword123!',
    role: 'farmer', isActive: true, isFacilityAgent: false
  });
  const agent = await User.create({
    name: 'Approved Facility Agent', email: 'approved-agent@example.test',
    phone: '260970100002', password: 'StrongPassword123!',
    role: 'agent', isActive: true, isFacilityAgent: true,
    agentApprovalStatus: 'approved'
  });

  await t.test('administrator-created facility is active immediately', async () => {
    const res = response();
    await createFacility({ user: admin, body: facilityBody({}) }, res);
    assert.equal(res.statusCode, 201);
    assert.equal(res.body.facility.status, 'active');
    assert.equal(await StorageFacility.countDocuments({ status: 'active' }), 1);
  });

  await t.test('only an active administrator-approved Agent can be assigned', async () => {
    const rejected = response();
    await createFacility({ user: admin, body: facilityBody({ name: 'Unapproved Assignment', agentEmail: farmer.email }) }, rejected);
    assert.equal(rejected.statusCode, 404);
    assert.equal(farmer.isFacilityAgent, false);

    const accepted = response();
    await createFacility({ user: admin, body: facilityBody({ name: 'Agent Assigned Facility', agentEmail: agent.email }) }, accepted);
    assert.equal(accepted.statusCode, 201);
    assert.equal(accepted.body.facility.agents.length, 1);
    assert.equal(String(accepted.body.facility.agents[0]._id), String(agent._id));
  });

  await t.test('facility status changes require an audit reason', async () => {
    const facility = await StorageFacility.findOne({ name: 'Central Market Produce Store' });
    const missingReason = response();
    await updateFacility({ user: admin, params: { id: String(facility._id) }, body: { status: 'suspended' } }, missingReason);
    assert.equal(missingReason.statusCode, 400);

    const updateRes = response();
    await updateFacility({
      user: admin,
      params: { id: String(facility._id) },
      body: { status: 'suspended', reason: 'Temporary site inspection required.' }
    }, updateRes);
    assert.equal(updateRes.statusCode, 200);
    assert.equal(updateRes.body.facility.status, 'suspended');
    assert.ok(await AdminAuditLog.exists({ targetId: facility._id, action: 'storage_facility_updated' }));
  });
});

test.after(async () => {
  if (mongoose.connection.readyState) await mongoose.disconnect();
  if (mongo) await mongo.stop();
});
