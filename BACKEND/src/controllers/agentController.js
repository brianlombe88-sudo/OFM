const mongoose = require('mongoose');
const User = require('../models/User');
const StorageFacility = require('../models/StorageFacility');
const StorageRequest = require('../models/StorageRequest');
const AdminAuditLog = require('../models/AdminAuditLog');
const Notification = require('../models/Notification');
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
      role: selectedRole, isActive: true, isFacilityAgent: selectedRole === 'agent'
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
        ? 'Facility agent account created. Assign the agent to a facility before they can manage storage operations.'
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

module.exports = { createAdminAccount, createAgentAccount, getAgentDashboard, recordStorageFee, confirmStoragePayment };
