const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const AgentInvitation = require('../models/AgentInvitation');
const AdminAuditLog = require('../models/AdminAuditLog');

const clean = value => typeof value === 'string' ? value.trim() : '';
const validEmail = value => typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const validId = value => mongoose.Types.ObjectId.isValid(value);

async function writeAudit(req, action, targetType, targetId, reason, metadata = {}) {
  await AdminAuditLog.create({
    actor: req.user._id,
    action,
    targetType,
    targetId,
    reason,
    metadata
  });
}

async function createManagedAccount(req, res) {
  try {
    const { name, email, phone, password, role } = req.body || {};
    const normalizedEmail = clean(email).toLowerCase();

    if (!['agent', 'farmer', 'transporter'].includes(role)) {
      return res.status(400).json({ message: 'Choose Agent, Farmer or Transporter.' });
    }
    if (!clean(name) || clean(name).length > 100 || !validEmail(email) ||
        clean(phone).length < 6 || clean(phone).length > 40 ||
        typeof password !== 'string' || password.length < 10 || password.length > 128) {
      return res.status(400).json({ message: 'Enter a valid name, email, phone number and password of at least 10 characters.' });
    }
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ message: 'An OFM account already uses that email address.' });
    }

    const isAgent = role === 'agent';
    const user = await User.create({
      name: clean(name),
      email: normalizedEmail,
      phone: clean(phone),
      password,
      role,
      isActive: true,
      isFacilityAgent: isAgent,
      agentApprovalStatus: isAgent ? 'approved' : 'not_applicable',
      agentApprovedAt: isAgent ? new Date() : undefined,
      agentApprovedBy: isAgent ? req.user._id : undefined,
      registrationSource: 'admin',
      accountCreatedBy: req.user._id
    });

    await writeAudit(
      req,
      'managed_account_created',
      'user',
      user._id,
      'Account provisioned directly by an administrator.',
      { role, email: normalizedEmail, agentApprovedDirectly: isAgent }
    );

    return res.status(201).json({
      message: isAgent
        ? 'Agent account created, approved and activated.'
        : role.charAt(0).toUpperCase() + role.slice(1) + ' account created and activated.',
      user: {
        _id: user._id, name: user.name, email: user.email, phone: user.phone,
        role: user.role, isActive: user.isActive,
        agentApprovalStatus: user.agentApprovalStatus
      }
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An OFM account already uses that email address.' });
    console.error('Managed account creation failed:', error.message);
    return res.status(500).json({ message: 'Unable to create this account.' });
  }
}

async function createAgentInvitation(req, res) {
  try {
    const email = clean(req.body?.email).toLowerCase();
    if (!validEmail(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (await User.exists({ email })) return res.status(409).json({ message: 'An OFM account already uses that email address.' });

    const activeInvitation = await AgentInvitation.findOne({
      email, status: 'pending', expiresAt: { $gt: new Date() }
    });
    if (activeInvitation) return res.status(409).json({ message: 'An unexpired invitation already exists for this email.' });

    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const invitation = await AgentInvitation.create({
      email,
      tokenHash,
      createdBy: req.user._id,
      createdByRole: 'admin',
      status: 'pending',
      expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000)
    });

    await writeAudit(req, 'agent_invitation_created', 'system', invitation._id,
      'Private single-use agent invitation created.', { email, expiresAt: invitation.expiresAt });

    return res.status(201).json({
      message: 'Private invitation created. Share it only with the intended recipient. It expires in 72 hours.',
      invitation: { email, token, expiresAt: invitation.expiresAt }
    });
  } catch (error) {
    console.error('Agent invitation creation failed:', error.message);
    return res.status(500).json({ message: 'Unable to create an agent invitation.' });
  }
}

async function acceptAgentInvitation(req, res) {
  let invitation;
  let accountCreated = false;
  try {
    const token = typeof req.body?.token === 'string' ? req.body.token : '';
    const email = clean(req.body?.email).toLowerCase();
    const name = clean(req.body?.name);
    const phone = clean(req.body?.phone);
    const password = req.body?.password;

    if (!/^[a-f0-9]{64}$/.test(token) || !validEmail(email) ||
        !name || name.length > 100 || phone.length < 6 || phone.length > 40 ||
        typeof password !== 'string' || password.length < 10 || password.length > 128) {
      return res.status(400).json({ message: 'Complete all fields and choose a password of at least 10 characters.' });
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    invitation = await AgentInvitation.findOneAndUpdate(
      { tokenHash, email, status: 'pending', expiresAt: { $gt: new Date() } },
      { $set: { status: 'used', usedAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!invitation) {
      return res.status(410).json({ message: 'This invitation is invalid, expired, already used or assigned to another email.' });
    }
    if (await User.exists({ email })) {
      invitation.status = 'revoked';
      invitation.revokedAt = new Date();
      await invitation.save();
      return res.status(409).json({ message: 'An OFM account already uses this email address.' });
    }

    const user = await User.create({
      name, email, phone, password, role: 'agent',
      isActive: false,
      isFacilityAgent: false,
      agentApprovalStatus: 'pending',
      registrationSource: 'invitation',
      invitedBy: invitation.createdBy
    });
    accountCreated = true;

    await AdminAuditLog.create({
      actor: invitation.createdBy,
      action: 'agent_registration_submitted',
      targetType: 'user',
      targetId: user._id,
      reason: 'Agent registration submitted through a private, email-bound invitation.',
      metadata: { email, invitationId: invitation._id }
    });

    return res.status(201).json({
      message: 'Your registration has been submitted. Your account will remain inactive until an administrator approves it.'
    });
  } catch (error) {
    if (invitation?._id && !accountCreated) {
      await AgentInvitation.updateOne(
        { _id: invitation._id, status: 'used' },
        { $set: { status: 'pending' }, $unset: { usedAt: 1 } }
      ).catch(() => {});
    }
    if (error.code === 11000) return res.status(409).json({ message: 'An OFM account already uses this email address.' });
    console.error('Agent invitation acceptance failed:', error.message);
    return res.status(500).json({ message: 'Unable to complete agent registration.' });
  }
}

async function listPendingAgents(req, res) {
  try {
    const [agents, invitations] = await Promise.all([
      User.find({ role: 'agent', agentApprovalStatus: 'pending', isActive: false, isAdminDeleted: { $ne: true } })
        .select('name email phone createdAt').sort({ createdAt: 1 }).limit(200).lean(),
      AgentInvitation.find({ status: 'pending', expiresAt: { $gt: new Date() } })
        .select('email createdAt expiresAt').sort({ createdAt: -1 }).limit(200).lean()
    ]);
    return res.json({ agents, invitations });
  } catch (error) {
    console.error('Pending agent list failed:', error.message);
    return res.status(500).json({ message: 'Unable to load pending agent applications.' });
  }
}

async function reviewAgent(req, res) {
  try {
    const { userId, decision, reason } = req.body || {};
    const note = clean(reason);
    if (!validId(userId) || !['approve', 'reject'].includes(decision) || note.length < 8 || note.length > 1000) {
      return res.status(400).json({ message: 'Choose approve or reject and provide a reason of at least 8 characters.' });
    }

    const agent = await User.findOne({
      _id: userId, role: 'agent', agentApprovalStatus: 'pending', isActive: false
    });
    if (!agent) return res.status(404).json({ message: 'Pending agent application not found.' });

    if (decision === 'approve') {
      agent.agentApprovalStatus = 'approved';
      agent.agentApprovedAt = new Date();
      agent.agentApprovedBy = req.user._id;
      agent.isFacilityAgent = true;
      agent.isActive = true;
    } else {
      agent.agentApprovalStatus = 'rejected';
      agent.agentRejectedAt = new Date();
      agent.agentRejectedBy = req.user._id;
      agent.isFacilityAgent = false;
      agent.isActive = false;
    }
    agent.adminActionReason = note;
    await agent.save();

    await writeAudit(req, decision === 'approve' ? 'agent_approved' : 'agent_rejected',
      'user', agent._id, note, { email: agent.email });

    return res.json({
      message: decision === 'approve' ? 'Agent approved and activated.' : 'Agent application rejected.',
      agent: {
        _id: agent._id, name: agent.name, email: agent.email,
        isActive: agent.isActive, agentApprovalStatus: agent.agentApprovalStatus
      }
    });
  } catch (error) {
    console.error('Agent review failed:', error.message);
    return res.status(500).json({ message: 'Unable to review this agent application.' });
  }
}

async function revokeAgentInvitation(req, res) {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: 'Invalid invitation.' });
    const invitation = await AgentInvitation.findOneAndUpdate(
      { _id: req.params.id, status: 'pending' },
      { $set: { status: 'revoked', revokedAt: new Date() } },
      { new: true }
    );
    if (!invitation) return res.status(404).json({ message: 'Open invitation not found.' });
    await writeAudit(req, 'agent_invitation_revoked', 'system', invitation._id,
      'Administrator revoked an unused agent invitation.', { email: invitation.email });
    return res.json({ message: 'Agent invitation revoked.' });
  } catch (error) {
    console.error('Agent invitation revocation failed:', error.message);
    return res.status(500).json({ message: 'Unable to revoke this invitation.' });
  }
}

module.exports = {
  createManagedAccount,
  createAgentInvitation,
  acceptAgentInvitation,
  listPendingAgents,
  reviewAgent,
  revokeAgentInvitation
};
