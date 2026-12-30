const mongoose = require('mongoose');
const User = require('../models/User');
const StorageFacility = require('../models/StorageFacility');
const StorageRequest = require('../models/StorageRequest');
const AdminAuditLog = require('../models/AdminAuditLog');
const Notification = require('../models/Notification');
const AgentInvitation = require('../models/AgentInvitation');
const crypto = require('crypto');
const { SUPPORTED_CURRENCIES } = require('../constants/currencies');

const validEmail = value => typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const clean = value => typeof value === 'string' ? value.trim() : '';

async function createAccount(req, res, allowedRoles, createdByRole) {
  try {
    const { name, email, phone, password, role } = req.body || {};
    const selectedRole = role || (allowedRoles.length === 1 ? allowedRoles[0] : '');
    if (!allowedRoles.includes(selectedRole)) {
      return res.status(400).json({ message: 'Choose an account type permitted for your role.' });
    }
    if (typeof name !== 'string' || !clean(name) || clean(name).length > 100 ||
        !validEmail(email) || clean(phone).length < 6 || clean(phone).length > 40 ||
        typeof password !== 'string' || password.length < 10 || password.length > 128) {
      return res.status(400).json({ message: 'Enter a name, valid email, phone number and an initial password of at least 10 characters.' });
    }
    const normalizedEmail = clean(email).toLowerCase();
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ message: 'An OFM account already uses that email address.' });
    }
    const user = await User.create({
      name: clean(name), email: normalizedEmail, phone: clean(phone), password,
      role: selectedRole,
      isActive: selectedRole !== 'agent' || (createdByRole === 'admin' && req.body?.approveImmediately === true),
      isFacilityAgent: selectedRole === 'agent' && createdByRole === 'admin' && req.body?.approveImmediately === true,
      agentApprovalStatus: selectedRole !== 'agent' ? 'not_applicable' : (createdByRole === 'admin' && req.body?.approveImmediately === true ? 'approved' : 'pending')
    });
    await AdminAuditLog.create({
      actor: req.user._id,
      action: createdByRole === 'admin' ? 'account_created_by_admin' : 'account_created_by_agent',
      targetType: 'user',
      targetId: user._id,
      reason: createdByRole === 'admin' ? 'Account created through private administrator onboarding.' : 'Account created by an authorised OFM facility agent.',
      metadata: { role: selectedRole, createdByRole, email: normalizedEmail }
    });
    return res.status(201).json({
      message: selectedRole === 'agent'
        ? 'Agent account created as pending. An administrator must approve and activate it before sign-in.'
        : 'Account created. Share the initial credentials privately with the account holder.',
      user: { _id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role, isFacilityAgent: user.isFacilityAgent, isActive: user.isActive }
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An OFM account already uses that email address.' });
    console.error('Account provisioning failed:', error.message);
    return res.status(500).json({ message: 'Unable to create this account.' });
  }
}

async function createAdminAccount(req, res) {
  return createAccount(req, res, ['agent', 'farmer', 'transporter'], 'admin');
}

async function createAgentAccount(req, res) {
  if (req.user?.role !== 'agent' || !req.user?.isFacilityAgent) {
    return res.status(403).json({ message: 'Authorised facility agent access is required.' });
  }
  return createAccount(req, res, ['farmer', 'transporter'], 'agent');
}


async function createAgentInvitation(req, res) {
  try {
    if (req.user?.role === 'agent' && !req.user?.isFacilityAgent) return res.status(403).json({ message: 'Only an approved facility agent can invite another agent.' });
    if (!['admin', 'agent'].includes(req.user?.role)) return res.status(403).json({ message: 'Administrator or approved agent access required.' });
    const email = clean(req.body?.email).toLowerCase();
    if (!validEmail(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (await User.exists({ email })) return res.status(409).json({ message: 'An OFM account already uses that email address.' });
    const existing = await AgentInvitation.findOne({ email, status: 'pending', expiresAt: { $gt: new Date() } });
    if (existing) return res.status(409).json({ message: 'An active invitation already exists for this email address.' });
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const invitation = await AgentInvitation.create({
      email, tokenHash, createdBy: req.user._id, createdByRole: req.user.role,
      expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000), status: 'pending'
    });
    await AdminAuditLog.create({
      actor: req.user._id, action: 'agent_invitation_created', targetType: 'system',
      targetId: invitation._id, reason: 'Private agent invitation created.',
      metadata: { email, createdByRole: req.user.role, expiresAt: invitation.expiresAt }
    });
    return res.status(201).json({ message: 'Private invitation link created. Share it only with the intended recipient; it expires in 72 hours.', invitation: { email, expiresAt: invitation.expiresAt, token: rawToken } });
  } catch (error) {
    console.error('Agent invitation failed:', error.message);
    return res.status(500).json({ message: 'Unable to create an agent invitation.' });
  }
}

async function acceptAgentInvitation(req, res) {
  try {
    const token = typeof req.body?.token === 'string' ? req.body.token : '';
    const email = clean(req.body?.email).toLowerCase();
    const { name, phone, password } = req.body || {};
    if (!/^[a-f0-9]{64}$/.test(token) || !validEmail(email) ||
        typeof name !== 'string' || !clean(name) || clean(name).length > 100 ||
        clean(phone).length < 6 || clean(phone).length > 40 ||
        typeof password !== 'string' || password.length < 10 || password.length > 128) {
      return res.status(400).json({ message: 'Complete all details and use a password of at least 10 characters.' });
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const invitation = await AgentInvitation.findOneAndUpdate(
      { tokenHash, email, status: 'pending', expiresAt: { $gt: new Date() } },
      { $set: { status: 'used', usedAt: new Date() } }, { new: true }
    );
    if (!invitation) return res.status(410).json({ message: 'This invitation is invalid, expired, already used or assigned to another email.' });
    if (await User.exists({ email })) {
      invitation.status = 'pending'; invitation.usedAt = undefined; await invitation.save();
      return res.status(409).json({ message: 'An OFM account already uses this email address.' });
    }
    const user = await User.create({ name: clean(name), email, phone: clean(phone), password, role: 'agent', isActive: false, isFacilityAgent: false, agentApprovalStatus: 'pending' });
    await AdminAuditLog.create({
      actor: invitation.createdBy, action: 'agent_registration_submitted', targetType: 'user',
      targetId: user._id, reason: 'Agent registered through a private invitation and is awaiting administrator approval.',
      metadata: { email, invitationId: invitation._id }
    });
    return res.status(201).json({ message: 'Registration submitted. Your account will remain inactive until an OFM administrator approves it.' });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An OFM account already uses this email address.' });
    console.error('Agent invitation acceptance failed:', error.message);
    return res.status(500).json({ message: 'Unable to complete agent registration.' });
  }
}


async function revokeAgentInvitation(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid invitation.' });
    const filter = { _id: req.params.id, status: 'pending' };
    if (req.user?.role !== 'admin') filter.createdBy = req.user._id;
    const invitation = await AgentInvitation.findOneAndUpdate(filter, { $set: { status: 'revoked', revokedAt: new Date() } }, { new: true });
    if (!invitation) return res.status(404).json({ message: 'Open invitation not found or you do not have permission to revoke it.' });
    await AdminAuditLog.create({ actor: req.user._id, action: 'agent_invitation_revoked', targetType: 'system', targetId: invitation._id, reason: 'Agent invitation revoked by its issuer or an administrator.', metadata: { email: invitation.email } });
    res.json({ message: 'Agent invitation revoked.' });
  } catch (error) {
    console.error('Agent invitation revocation failed:', error.message);
    res.status(500).json({ message: 'Unable to revoke this invitation.' });
  }
}

async function listPendingAgents(req, res) {
  try {
    const users = await User.find({ role: 'agent', agentApprovalStatus: 'pending', isAdminDeleted: { $ne: true } })
      .select('name email phone createdAt').sort({ createdAt: 1 }).limit(200);
    const invitations = await AgentInvitation.find({ status: 'pending', expiresAt: { $gt: new Date() } })
      .select('email createdByRole createdAt expiresAt').sort({ createdAt: -1 }).limit(200);
    res.json({ users, invitations });
  } catch (error) { res.status(500).json({ message: 'Unable to load pending agent approvals.' }); }
}

async function reviewAgent(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid agent account.' });
    const action = req.body?.action;
    if (!['approve', 'reject'].includes(action)) return res.status(400).json({ message: 'Choose approve or reject.' });
    const user = await User.findOne({ _id: req.params.id, role: 'agent', agentApprovalStatus: 'pending', isActive: false });
    if (!user) return res.status(404).json({ message: 'Pending agent account not found.' });
    if (action === 'approve') {
      user.isActive = true;
      user.isFacilityAgent = true;
      user.agentApprovalStatus = 'approved';
      await user.save();
    } else {
      user.isActive = false;
      user.isFacilityAgent = false;
      user.agentApprovalStatus = 'rejected';
      user.adminActionReason = 'Agent registration rejected by administrator.';
      await user.save();
    }
    await AdminAuditLog.create({
      actor: req.user._id, action: action === 'approve' ? 'agent_account_approved' : 'agent_account_rejected',
      targetType: 'user', targetId: user._id, reason: 'Administrator-only agent account review.',
      metadata: { email: user.email, role: user.role }
    });
    res.json({ message: action === 'approve' ? 'Agent approved and activated.' : 'Agent registration rejected.', user: { _id: user._id, email: user.email, isActive: user.isActive, isFacilityAgent: user.isFacilityAgent } });
  } catch (error) {
    console.error('Agent review failed:', error.message);
    res.status(500).json({ message: 'Unable to review this agent account.' });
  }
}

async function getAgentDashboard(req, res) {
  try {
    if (req.user?.role !== 'agent' || !req.user?.isFacilityAgent) {
      return res.status(403).json({ message: 'Authorised facility agent access is required.' });
    }
    const facilities = await StorageFacility.find({ agents: req.user._id })
      .select('name marketName location status capacity reservedCapacity capacityUnit')
      .sort({ marketName: 1 });
    const facilityIds = facilities.map(item => item._id);
    const requests = await StorageRequest.find({ facility: { $in: facilityIds } })
      .populate('buyer', 'name phone')
      .populate('seller', 'name phone')
      .populate('facility', 'name marketName location')
      .populate('order', 'receiptNumber status')
      .sort({ updatedAt: -1 }).limit(100);
    const summary = {
      facilities: facilities.length,
      awaitingReview: requests.filter(item => item.status === 'requested').length,
      stored: requests.filter(item => item.status === 'stored').length,
      awaitingCollection: requests.filter(item => ['stored', 'dispatched'].includes(item.status)).length,
      paymentsDue: requests.filter(item => ['unpaid', 'partial'].includes(item.storagePaymentStatus)).length
    };
    res.json({ summary, facilities, requests });
  } catch (error) {
    console.error('Agent dashboard load failed:', error.message);
    res.status(500).json({ message: 'Unable to load the agent workspace.' });
  }
}

async function assignedRequest(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    res.status(400).json({ message: 'Invalid storage request.' });
    return null;
  }
  const request = await StorageRequest.findById(req.params.id);
  if (!request) {
    res.status(404).json({ message: 'Storage request not found.' });
    return null;
  }
  const facility = await StorageFacility.findOne({ _id: request.facility, agents: req.user._id });
  if (!facility) {
    res.status(403).json({ message: 'This request is not assigned to your facility account.' });
    return null;
  }
  return request;
}

async function recordStorageFee(req, res) {
  try {
    const request = await assignedRequest(req, res);
    if (!request) return;
    const { amount, currency, description, storageDays } = req.body || {};
    const feeAmount = Number(amount);
    const days = Number(storageDays);
    if (!Number.isFinite(feeAmount) || feeAmount <= 0 || feeAmount > 100000000 ||
        !SUPPORTED_CURRENCIES.includes(currency) || !Number.isInteger(days) || days < 1 || days > 365 ||
        typeof description !== 'string' || !description.trim() || description.trim().length > 160) {
      return res.status(400).json({ message: 'Enter a valid fee, currency, storage duration and fee description.' });
    }
    if (!['stored', 'dispatched', 'collected'].includes(request.status)) {
      return res.status(409).json({ message: 'A storage fee can be recorded after the goods have been stored or collected.' });
    }
    const paid = (request.storagePayments || []).reduce((sum, item) => sum + Number(item.amount || 0), 0);
    if (paid > 0) return res.status(409).json({ message: 'A fee cannot be changed after a payment has been recorded. Contact an administrator to correct a disputed charge.' });
    request.storageFee = { amount: feeAmount, currency, description: description.trim(), storageDays: days, recordedBy: req.user._id, recordedAt: new Date() };
    request.storagePaymentStatus = 'unpaid';
    request.events.push({ status: 'storage_fee_recorded', note: `${currency} ${feeAmount.toFixed(2)} · ${days} day(s) · ${description.trim()}`, actor: req.user._id });
    await request.save();
    await Notification.create({ user: request.buyer, order: request.order, type: 'storage_update', title: 'Storage charge recorded', message: `The facility recorded a storage charge of ${currency} ${feeAmount.toFixed(2)} for ${days} day(s).` }).catch(() => {});
    res.json({ request, message: 'Storage fee recorded and the buyer has been notified.' });
  } catch (error) {
    console.error('Storage fee recording failed:', error.message);
    res.status(500).json({ message: 'Unable to record the storage fee.' });
  }
}

async function confirmStoragePayment(req, res) {
  try {
    const request = await assignedRequest(req, res);
    if (!request) return;
    const { amount, method, reference = '', note = '' } = req.body || {};
    const paymentAmount = Number(amount);
    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0 || paymentAmount > 100000000 ||
        !['cash', 'mobile_money', 'bank_transfer'].includes(method) ||
        typeof reference !== 'string' || reference.trim().length > 120 ||
        typeof note !== 'string' || note.trim().length > 300) {
      return res.status(400).json({ message: 'Enter a valid payment amount, method and optional reference.' });
    }
    if (!request.storageFee || !request.storageFee.amount || !['unpaid', 'partial'].includes(request.storagePaymentStatus)) {
      return res.status(409).json({ message: 'There is no outstanding facility charge to receive.' });
    }
    if (['mobile_money', 'bank_transfer'].includes(method) && !reference.trim()) {
      return res.status(400).json({ message: 'A transaction reference is required for mobile money or bank transfer.' });
    }
    const priorPayments = request.storagePayments || [];
    const paid = priorPayments.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const balance = Math.max(0, Number(request.storageFee.amount) - paid);
    if (request.storageFee.currency !== (req.body.currency || request.storageFee.currency)) {
      return res.status(400).json({ message: 'Payment currency must match the recorded storage fee.' });
    }
    if (paymentAmount > balance + 0.000001) {
      return res.status(400).json({ message: `Payment exceeds the outstanding balance of ${request.storageFee.currency} ${balance.toFixed(2)}.` });
    }
    if (reference.trim() && priorPayments.some(item => item.reference && item.reference.toLowerCase() === reference.trim().toLowerCase())) {
      return res.status(409).json({ message: 'That payment reference has already been recorded for this storage request.' });
    }
    request.storagePayments.push({ amount: paymentAmount, currency: request.storageFee.currency, method, reference: reference.trim(), note: note.trim(), receivedBy: req.user._id, receivedAt: new Date() });
    const totalPaid = paid + paymentAmount;
    request.storagePaymentStatus = totalPaid + 0.000001 >= Number(request.storageFee.amount) ? 'paid' : 'partial';
    request.events.push({ status: 'storage_payment_received', note: `${request.storageFee.currency} ${paymentAmount.toFixed(2)} received by ${method.replace('_', ' ')}.${reference.trim() ? ` Ref: ${reference.trim()}` : ''}`, actor: req.user._id });
    await request.save();
    await Notification.create({ user: request.buyer, order: request.order, type: 'storage_update', title: 'Storage payment recorded', message: `The facility recorded ${request.storageFee.currency} ${paymentAmount.toFixed(2)} as received. Current status: ${request.storagePaymentStatus}.` }).catch(() => {});
    res.json({ request, message: request.storagePaymentStatus === 'paid' ? 'Facility charge marked as paid.' : 'Part-payment recorded. An outstanding balance remains.' });
  } catch (error) {
    console.error('Storage payment confirmation failed:', error.message);
    res.status(500).json({ message: 'Unable to record the facility payment.' });
  }
}

module.exports = { createAdminAccount, createAgentAccount, createAgentInvitation, acceptAgentInvitation, revokeAgentInvitation, listPendingAgents, reviewAgent, getAgentDashboard, recordStorageFee, confirmStoragePayment };
