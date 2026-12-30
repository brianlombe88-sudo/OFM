const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../src/models/User');
const { register, login } = require('../src/controllers/authController');
const AgentInvitation = require('../src/models/AgentInvitation');
const AdminAuditLog = require('../src/models/AdminAuditLog');
const StorageFacility = require('../src/models/StorageFacility');
const { createFacility, updateFacility } = require('../src/controllers/storageController');
const {
  createManagedAccount,
  createAgentInvitation,
  acceptAgentInvitation,
  listPendingAgents,
  reviewAgent,
  revokeAgentInvitation
} = require('../src/controllers/accountManagementController');

let mongo;
let admin;

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('administrator account onboarding and agent approval lifecycle', async t => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  process.env.JWT_SECRET = 'ofm-account-management-test-secret-32-bytes';
  admin = await User.create({
    name: 'OFM Test Admin',
    email: 'admin@example.test',
    phone: '260970000000',
    password: 'StrongAdminPassword123!',
    role: 'admin',
    isActive: true
  });

  await t.test('public registration rejects farmer and transporter account types', async () => {
    for (const role of ['farmer', 'transporter']) {
      const res = response();
      await register({ body: {
        name: 'Public Applicant', email: role + '-public@example.test',
        phone: '260970000099', password: 'StrongPassword123!', role
      } }, res);
      assert.equal(res.statusCode, 403);
      assert.equal(await User.exists({ email: role + '-public@example.test' }), null);
    }
  });

  await t.test('pending agent cannot sign in before administrator approval', async () => {
    const pending = await User.create({
      name: 'Pending Agent', email: 'pending-login@example.test',
      phone: '260970000098', password: 'StrongPassword123!',
      role: 'agent', isActive: false, isFacilityAgent: false,
      agentApprovalStatus: 'pending'
    });
    const res = response();
    await login({ body: { email: pending.email, password: 'StrongPassword123!' } }, res);
    assert.equal(res.statusCode, 403);
    assert.match(res.body.message, /awaiting administrator approval/i);
  });

  await t.test('admin can create farmer and transporter accounts as active', async () => {
    for (const role of ['farmer', 'transporter']) {
      const res = response();
      await createManagedAccount({
        user: admin,
        body: { name: role, email: role + '@example.test', phone: '260970000001', password: 'StrongPassword123!', role }
      }, res);
      assert.equal(res.statusCode, 201);
      assert.equal(res.body.user.role, role);
      assert.equal(res.body.user.isActive, true);
    }
  });

  await t.test('admin-created agent is immediately approved and active', async () => {
    const res = response();
    await createManagedAccount({
      user: admin,
      body: { name: 'Direct Agent', email: 'direct-agent@example.test', phone: '260970000002', password: 'StrongPassword123!', role: 'agent' }
    }, res);
    assert.equal(res.statusCode, 201);
    assert.equal(res.body.user.agentApprovalStatus, 'approved');
    const saved = await User.findById(res.body.user._id);
    assert.equal(saved.isActive, true);
    assert.equal(saved.isFacilityAgent, true);
  });

  await t.test('private invitation is email-bound, single-use and pending until admin approval', async () => {
    const inviteRes = response();
    await createAgentInvitation({ user: admin, body: { email: 'invited-agent@example.test' } }, inviteRes);
    assert.equal(inviteRes.statusCode, 201);
    const token = inviteRes.body.invitation.token;

    const wrongEmailRes = response();
    await acceptAgentInvitation({
      body: { token, email: 'other@example.test', name: 'Wrong Email', phone: '260970000003', password: 'StrongPassword123!' }
    }, wrongEmailRes);
    assert.equal(wrongEmailRes.statusCode, 410);

    const acceptRes = response();
    await acceptAgentInvitation({
      body: { token, email: 'invited-agent@example.test', name: 'Invited Agent', phone: '260970000004', password: 'StrongPassword123!' }
    }, acceptRes);
    assert.equal(acceptRes.statusCode, 201);
    const pending = await User.findOne({ email: 'invited-agent@example.test' });
    assert.ok(pending);
    assert.equal(pending.role, 'agent');
    assert.equal(pending.isActive, false);
    assert.equal(pending.isFacilityAgent, false);
    assert.equal(pending.agentApprovalStatus, 'pending');

    const replayRes = response();
    await acceptAgentInvitation({
      body: { token, email: 'invited-agent@example.test', name: 'Replay', phone: '260970000004', password: 'StrongPassword123!' }
    }, replayRes);
    assert.equal(replayRes.statusCode, 410);

    const listRes = response();
    await listPendingAgents({ user: admin }, listRes);
    assert.ok(listRes.body.agents.some(agent => agent.email === 'invited-agent@example.test'));

    const approveRes = response();
    await reviewAgent({
      user: admin,
      body: { userId: String(pending._id), decision: 'approve', reason: 'Identity and role details reviewed.' }
    }, approveRes);
    assert.equal(approveRes.statusCode, 200);
    const approved = await User.findById(pending._id);
    assert.equal(approved.isActive, true);
    assert.equal(approved.isFacilityAgent, true);
    assert.equal(approved.agentApprovalStatus, 'approved');
  });

  await t.test('administrator can revoke an unused invitation', async () => {
    const inviteRes = response();
    await createAgentInvitation({ user: admin, body: { email: 'revoke-me@example.test' } }, inviteRes);
    const id = String((await AgentInvitation.findOne({ email: 'revoke-me@example.test' }))._id);
    const revokeRes = response();
    await revokeAgentInvitation({ user: admin, params: { id } }, revokeRes);
    assert.equal(revokeRes.statusCode, 200);
    const invitation = await AgentInvitation.findById(id);
    assert.equal(invitation.status, 'revoked');
  });

  await t.test('administrator-created facilities activate immediately and only approved agents can be assigned', async () => {
    const farmer = await User.create({
      name: 'Regular Farmer', email: 'facility-farmer@example.test',
      phone: '260970000111', password: 'StrongPassword123!',
      role: 'farmer', isActive: true, isFacilityAgent: false
    });
    const approvedAgent = await User.create({
      name: 'Approved Facility Agent', email: 'facility-agent@example.test',
      phone: '260970000112', password: 'StrongPassword123!',
      role: 'agent', isActive: true, isFacilityAgent: true,
      agentApprovalStatus: 'approved'
    });
    const facilityPayload = {
      name: 'Central Market Produce Store', marketName: 'Central Market',
      province: 'Lusaka', district: 'Lusaka', town: 'Lusaka',
      address: 'Market storage block A', capacity: 2500,
      capacityUnit: 'kg'
    };

    const rejected = response();
    await createFacility({ user: admin, body: { ...facilityPayload, agentEmail: farmer.email } }, rejected);
    assert.equal(rejected.statusCode, 404);
    assert.equal(farmer.isFacilityAgent, false);

    const created = response();
    await createFacility({ user: admin, body: { ...facilityPayload, agentEmail: approvedAgent.email } }, created);
    assert.equal(created.statusCode, 201);
    assert.equal(created.body.facility.status, 'active');
    assert.equal(created.body.facility.agents.length, 1);
    assert.equal(String(created.body.facility.agents[0]._id), String(approvedAgent._id));

    const missingReason = response();
    await updateFacility({ user: admin, params: { id: String(created.body.facility._id) }, body: { status: 'suspended' } }, missingReason);
    assert.equal(missingReason.statusCode, 400);

    const updated = response();
    await updateFacility({
      user: admin,
      params: { id: String(created.body.facility._id) },
      body: { status: 'suspended', reason: 'Temporary site inspection required.' }
    }, updated);
    assert.equal(updated.statusCode, 200);
    assert.equal(updated.body.facility.status, 'suspended');
    assert.ok(await StorageFacility.exists({ _id: created.body.facility._id, status: 'suspended' }));
  });

  assert.ok(await AdminAuditLog.countDocuments() >= 5);
});

test.after(async () => {
  if (mongoose.connection.readyState) await mongoose.disconnect();
  if (mongo) await mongo.stop();
});
