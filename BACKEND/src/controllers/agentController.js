const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const AgentInvitation = require('../models/AgentInvitation');
const AdminAuditLog = require('../models/AdminAuditLog');

const canManageInvitations = user =>
  user?.role === 'admin' ||
  (user?.role === 'agent' && user.agentStatus === 'approved' && user.isActive);

const clean = (value, max = 160) => typeof value === 'string' ? value.trim().slice(0, max) : '';

async function audit(actor, action, targetType, targetId, reason, metadata = {}) {
  await AdminAuditLog.create({ actor: actor._id, action, targetType, targetId: targetId || null, reason, metadata });
}

const createInvitation = async (req, res) => {
  try {
    if (!canManageInvitations(req.user)) return res.status(403).json({ message: 'Only an administrator or approved agent can issue agent invitations.' });
    const invitedEmail = clean(req.body?.email, 254).toLowerCase() || null;
    const invitedRole = clean(req.body?.role, 30).toLowerCase() || 'agent';
    if (!['agent', 'farmer', 'transporter'].includes(invitedRole)) {
      return res.status(400).json({ message: 'Invitations may be issued for agent, farmer or transporter accounts only.' });
    }
    if (invitedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(invitedEmail)) {
      return res.status(400).json({ message: 'Enter a valid email address or leave it blank.' });
    }
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const invitation = await AgentInvitation.create({
      tokenHash, invitedEmail, invitedRole, invitedBy: req.user._id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    });
    await audit(req.user, 'agent_invitation_created', 'system', invitation._id, 'Created a single-use participant registration invitation.', { invitedEmail });
    res.status(201).json({
      invitation: {
        token: rawToken,
        invitedEmail,
        invitedRole,
        expiresAt: invitation.expiresAt
      },
      message: 'Share this private invitation token directly with the intended applicant. It can be used once.'
    });
  } catch (error) {
    console.error('Agent invitation creation failed:', error.message);
    res.status(500).json({ message: 'Unable to create agent invitation.' });
  }
};

const registerInvitedAgent = async (req, res) => {
  try {
    const token = clean(req.body?.invitationToken, 200);
    const name = clean(req.body?.name, 100);
    const email = clean(req.body?.email, 254).toLowerCase();
    const phone = clean(req.body?.phone, 40);
    const password = req.body?.password;
    if (!/^[a-f0-9]{64}$/i.test(token) || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        phone.length < 6 || typeof password !== 'string' || password.length < 12 || password.length > 128) {
      return res.status(400).json({ message: 'Provide a valid invitation, name, email, phone and a password of at least 12 characters.' });
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const invitation = await AgentInvitation.findOne({
      tokenHash, consumedAt: null, expiresAt: { $gt: new Date() }
    });
    if (!invitation) return res.status(400).json({ message: 'This invitation is invalid, expired or already used.' });
    if (invitation.invitedEmail && invitation.invitedEmail !== email) {
      return res.status(403).json({ message: 'This invitation was issued for a different email address.' });
    }
    if (await User.exists({ email })) return res.status(409).json({ message: 'An account with this email already exists.' });

    const claimed = await AgentInvitation.findOneAndUpdate(
      { _id: invitation._id, consumedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { consumedAt: new Date() } },
      { new: true }
    );
    if (!claimed) return res.status(409).json({ message: 'This invitation has already been used.' });

    const agent = await User.create({
      name, email, phone, password, role: invitation.invitedRole,
      isActive: invitation.invitedRole !== 'agent',
      agentStatus: invitation.invitedRole === 'agent' ? 'pending' : 'not_applicable',
      agentInvitedBy: invitation.invitedRole === 'agent' ? invitation.invitedBy : null,
      accountCreatedBy: invitation.invitedBy,
      verification: invitation.invitedRole === 'agent' ? undefined : { status: 'pending', submittedAt: new Date() }
    });
    await audit(
      { _id: invitation.invitedBy },
      invitation.invitedRole === 'agent' ? 'agent_application_submitted' : 'managed_account_registered',
      'user',
      agent._id,
      invitation.invitedRole === 'agent' ? 'Agent submitted an application using a private invitation.' : 'Farmer or transporter registered using a private invitation.',
      { email, role: invitation.invitedRole }
    );
    res.status(201).json({
      message: invitation.invitedRole === 'agent'
        ? 'Your agent application has been submitted. An administrator must approve it before you can sign in.'
        : 'Your account has been created. Identity and role verification is pending administrator review.',
      application: { id: agent._id, name: agent.name, email: agent.email, role: agent.role, status: invitation.invitedRole === 'agent' ? agent.agentStatus : agent.verification.status }
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An account with this email already exists.' });
    console.error('Invited agent registration failed:', error.message);
    res.status(500).json({ message: 'Unable to submit agent application.' });
  }
};

const listPendingAgents = async (req, res) => {
  try {
    if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Administrator approval is required.' });
    const agents = await User.find({ role: 'agent', agentStatus: { $in: ['pending', 'rejected'] } })
      .select('-password')
      .populate('agentInvitedBy', 'name email role')
      .sort({ createdAt: -1 }).limit(100).lean();
    res.json({ agents });
  } catch (error) {
    console.error('Agent applications could not be loaded:', error.message);
    res.status(500).json({ message: 'Unable to load agent applications.' });
  }
};

const reviewAgent = async (req, res) => {
  try {
    if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Only an administrator can approve or reject agents.' });
    const { id } = req.params;
    const action = req.body?.action;
    const reason = clean(req.body?.reason, 1000);
    if (!mongoose.Types.ObjectId.isValid(id) || !['approve', 'reject'].includes(action) || reason.length < 8) {
      return res.status(400).json({ message: 'Choose approve or reject and provide a reason of at least 8 characters.' });
    }
    const agent = await User.findOne({ _id: id, role: 'agent' });
    if (!agent) return res.status(404).json({ message: 'Agent application not found.' });
    if (agent.agentStatus !== 'pending') return res.status(409).json({ message: 'Only pending agent applications can be reviewed.' });

    agent.agentStatus = action === 'approve' ? 'approved' : 'rejected';
    agent.isActive = action === 'approve';
    agent.agentApprovedBy = action === 'approve' ? req.user._id : null;
    agent.agentApprovedAt = action === 'approve' ? new Date() : null;
    agent.agentReviewNote = reason;
    await agent.save();
    await audit(req.user, action === 'approve' ? 'agent_approved' : 'agent_rejected', 'user', agent._id, reason);
    res.json({
      message: action === 'approve' ? 'Agent approved and activated.' : 'Agent application rejected.',
      agent: { id: agent._id, name: agent.name, email: agent.email, role: agent.role, agentStatus: agent.agentStatus, isActive: agent.isActive }
    });
  } catch (error) {
    console.error('Agent review failed:', error.message);
    res.status(500).json({ message: 'Unable to review agent application.' });
  }
};


const listPendingVerification = async (req, res) => {
  try {
    if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Administrator review is required.' });
    const accounts = await User.find({
      role: { $in: ['farmer', 'transporter'] },
      'verification.status': { $in: ['pending', 'rejected'] }
    }).select('-password').populate('accountCreatedBy', 'name email role').sort({ createdAt: -1 }).limit(100).lean();
    res.json({ accounts });
  } catch (error) {
    console.error('Verification queue could not be loaded:', error.message);
    res.status(500).json({ message: 'Unable to load verification queue.' });
  }
};

const reviewManagedAccount = async (req, res) => {
  try {
    if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Only an administrator can verify farmer and transporter accounts.' });
    const { id } = req.params;
    const action = req.body?.action;
    const reason = clean(req.body?.reason, 1000);
    if (!mongoose.Types.ObjectId.isValid(id) || !['verify', 'reject'].includes(action) || reason.length < 8) {
      return res.status(400).json({ message: 'Choose verify or reject and provide a reason of at least 8 characters.' });
    }
    const account = await User.findOne({ _id: id, role: { $in: ['farmer', 'transporter'] } });
    if (!account) return res.status(404).json({ message: 'Farmer or transporter account not found.' });
    if (account.verification?.status !== 'pending') return res.status(409).json({ message: 'Only pending accounts can be reviewed.' });
    account.verification.status = action === 'verify' ? 'verified' : 'rejected';
    account.verification.reviewedAt = new Date();
    account.verification.reviewedBy = req.user._id;
    account.verification.reviewNote = reason;
    account.isIdVerified = action === 'verify';
    if (account.role === 'farmer') account.isFarmVerified = action === 'verify';
    await account.save();
    await audit(req.user, action === 'verify' ? 'managed_account_verified' : 'managed_account_verification_rejected', 'user', account._id, reason, { role: account.role });
    res.json({
      message: action === 'verify' ? 'Account verified.' : 'Account verification rejected.',
      account: { id: account._id, name: account.name, email: account.email, role: account.role, verification: account.verification }
    });
  } catch (error) {
    console.error('Managed account verification failed:', error.message);
    res.status(500).json({ message: 'Unable to review account verification.' });
  }
};


const listMyRegistrations = async (req, res) => {
  try {
    if (!canManageInvitations(req.user) || req.user.role !== 'agent') {
      return res.status(403).json({ message: 'Only an approved agent can view their registered accounts.' });
    }
    const accounts = await User.find({ accountCreatedBy: req.user._id })
      .select('name email phone role isActive agentStatus verification.status createdAt')
      .sort({ createdAt: -1 }).limit(100).lean();
    res.json({ accounts });
  } catch (error) {
    console.error('Agent registration list failed:', error.message);
    res.status(500).json({ message: 'Unable to load your registered accounts.' });
  }
};

module.exports = { createInvitation, registerInvitedAgent, listPendingAgents, reviewAgent, listPendingVerification, reviewManagedAccount, listMyRegistrations };
