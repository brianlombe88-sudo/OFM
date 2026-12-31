const mongoose = require('mongoose');
const crypto = require('crypto');
const User = require('../models/User');
const Order = require('../models/Order');
const StorageFacility = require('../models/StorageFacility');
const StorageRequest = require('../models/StorageRequest');
const Notification = require('../models/Notification');
const AdminAuditLog = require('../models/AdminAuditLog');
const { canRequestStorage } = require('../services/storageState');

const OPEN_STATUSES = ['requested', 'approved', 'received', 'stored'];

async function notify(user, request, title, message) {
  if (!user) return;
  await Notification.create({
    user, order: request.order, type: 'storage_update', title, message
  });
}

async function listFacilities(req, res) {
  try {
    const facilities = await StorageFacility.find({ status: 'active' })
      .select('-agents -createdBy')
      .sort({ 'location.province': 1, marketName: 1 });
    res.set('Cache-Control', 'public, max-age=30');
    res.json({ facilities });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load storage facilities.' });
  }
}

async function listManagedFacilities(req, res) {
  try {
    const facilities = await StorageFacility.find()
      .populate('agents', 'name email phone role')
      .sort({ createdAt: -1 });
    res.json({ facilities });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load facility records.' });
  }
}

async function listMyFacilities(req, res) {
  try {
    const facilities = await StorageFacility.find({ agents: req.user._id })
      .select('-createdBy')
      .sort({ marketName: 1 });
    res.json({ facilities });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load your assigned facilities.' });
  }
}

async function createFacility(req, res) {
  try {
    const body = req.body || {};
    const required = ['name', 'marketName', 'province', 'district', 'town', 'address', 'capacityUnit'];
    if (required.some(key => typeof body[key] !== 'string' || !body[key].trim()) ||
        !Number.isFinite(Number(body.capacity)) || Number(body.capacity) <= 0) {
      return res.status(400).json({ message: 'Complete the facility name, market, location, capacity and capacity unit.' });
    }
    let agent = null;
    if (req.user.role === 'agent' && body.agentEmail) {
      return res.status(403).json({ message: 'Agents can register a facility for themselves but cannot assign another account as facility agent.' });
    }
    if (body.agentEmail) {
      if (typeof body.agentEmail !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.agentEmail.trim())) {
        return res.status(400).json({ message: 'Enter a valid facility agent email.' });
      }
      agent = await User.findOne({ email: body.agentEmail.trim().toLowerCase(), isActive: true });
      if (!agent) return res.status(404).json({ message: 'No active OFM account was found for that agent email.' });
      if (agent.role !== 'agent' || agent.agentStatus !== 'approved') {
        return res.status(400).json({ message: 'Only an approved OFM agent can be assigned to a storage facility.' });
      }
    }
    const facility = await StorageFacility.create({
      name: body.name.trim(), marketName: body.marketName.trim(),
      location: {
        province: body.province.trim(), district: body.district.trim(),
        town: body.town.trim(), address: body.address.trim()
      },
      contactPhone: String(body.contactPhone || '').trim(),
      capacity: Number(body.capacity), capacityUnit: body.capacityUnit.trim(),
      agents: req.user.role === 'agent' ? [req.user._id] : agent ? [agent._id] : [], createdBy: req.user._id, status: req.user.role === 'admin' ? 'active' : 'pending'
    });
    if (agent) {
      agent.isFacilityAgent = true;
      await agent.save();
    }
    if (req.user.role === 'agent' && !req.user.isFacilityAgent) {
      await User.updateOne({ _id: req.user._id }, { $set: { isFacilityAgent: true } });
    }
    await AdminAuditLog.create({
      actor: req.user._id, action: req.user.role === 'admin' ? 'storage_facility_created_by_admin' : 'storage_facility_submitted_by_agent',
      targetType: 'system', targetId: facility._id,
      reason: req.user.role === 'admin' ? 'Administrator registered a storage facility.' : 'Approved agent submitted a storage facility for review.',
      metadata: { entityType: 'storage_facility', status: facility.status, marketName: facility.marketName }
    });
    const populated = await StorageFacility.findById(facility._id).populate('agents', 'name email phone role');
    res.status(201).json({ facility: populated, message: req.user.role === 'admin' ? 'Facility registered and activated by the administrator.' : 'Facility submitted for administrator approval. It will become active after the site and its capacity are verified.' });
  } catch (error) {
    if (error.name === 'ValidationError') return res.status(400).json({ message: 'Facility details are invalid.' });
    res.status(500).json({ message: 'Unable to register facility.' });
  }
}

async function updateFacility(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid facility id.' });
    const body = req.body || {};
    const allowed = ['pending', 'active', 'suspended'];
    if (!allowed.includes(body.status)) return res.status(400).json({ message: 'Choose pending, active or suspended.' });
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 1000) : '';
    if (reason.length < 4) return res.status(400).json({ message: 'Provide a reason of at least 4 characters.' });
    const facility = await StorageFacility.findByIdAndUpdate(
      req.params.id, { $set: { status: body.status } }, { new: true, runValidators: true }
    ).populate('agents', 'name email phone role');
    if (!facility) return res.status(404).json({ message: 'Facility not found.' });
    await AdminAuditLog.create({
      actor: req.user._id, action: 'storage_facility_status_changed', targetType: 'system', targetId: facility._id,
      reason, metadata: { entityType: 'storage_facility', status: body.status }
    });
    res.json({ facility, message: `Facility status changed to ${body.status}.` });
  } catch (error) {
    res.status(500).json({ message: 'Unable to update facility.' });
  }
}

async function listRequests(req, res) {
  try {
    let filter = {};
    if (req.user.isFacilityAgent) {
      const facilities = await StorageFacility.find({ agents: req.user._id }).select('_id');
      filter = { $or: [{ facility: { $in: facilities.map(item => item._id) } }, { buyer: req.user._id }, { seller: req.user._id }] };
    } else if (req.user.role === 'buyer') filter = { buyer: req.user._id };
    else if (['farmer', 'marketeer'].includes(req.user.role)) filter = { seller: req.user._id };
    else if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Storage requests are not available for this account.' });
    }
    const requests = await StorageRequest.find(filter)
      .populate('buyer', 'name phone')
      .populate('seller', 'name phone')
      .populate('facility', 'name marketName location contactPhone capacity capacityUnit')
      .populate('order', 'status receiptNumber')
      .sort({ createdAt: -1 }).limit(100);
    res.json({ requests });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load storage requests.' });
  }
}

async function createRequest(req, res) {
  try {
    const { orderId, facilityId, buyerNote = '' } = req.body || {};
    if (!mongoose.Types.ObjectId.isValid(orderId) || !mongoose.Types.ObjectId.isValid(facilityId)) {
      return res.status(400).json({ message: 'Choose a valid order and storage facility.' });
    }
    if (typeof buyerNote !== 'string' || buyerNote.length > 500) {
      return res.status(400).json({ message: 'Your note must be 500 characters or fewer.' });
    }
    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (!order.buyer.equals(req.user._id)) return res.status(403).json({ message: 'Only the buyer who placed this order can request storage.' });
    if (!canRequestStorage(order)) {
      return res.status(400).json({ message: 'Storage is available for pickup orders once the seller has accepted and started preparing them.' });
    }
    const existing = await StorageRequest.findOne({ order: order._id, status: { $in: OPEN_STATUSES } });
    if (existing) return res.status(409).json({ message: 'This order already has an active storage request.', request: existing });
    const facility = await StorageFacility.findOne({ _id: facilityId, status: 'active' });
    if (!facility) return res.status(404).json({ message: 'This facility is not currently accepting storage requests.' });
    const unit = order.productSnapshot?.unit || 'unit';
    if (unit.toLowerCase() !== facility.capacityUnit.toLowerCase()) {
      return res.status(400).json({ message: `This facility records capacity in ${facility.capacityUnit}; this order is measured in ${unit}.` });
    }
    const request = await StorageRequest.create({
      order: order._id, buyer: order.buyer, seller: order.seller, facility: facility._id,
      productTitle: order.productSnapshot?.title || 'Produce order',
      quantity: order.quantity, unit, buyerNote: buyerNote.trim(),
      events: [{ status: 'requested', note: 'Buyer requested temporary storage.', actor: req.user._id }]
    });
    await notify(order.seller, request, 'Storage requested', 'The buyer has requested temporary market storage for this order.');
    res.status(201).json({ request, message: 'Storage request sent to the facility for review. Capacity is not reserved until approved.' });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An active storage request already exists for this order.' });
    res.status(500).json({ message: 'Unable to submit storage request.' });
  }
}

async function updateRequest(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid storage request id.' });
    const { action, note = '' } = req.body || {};
    if (typeof note !== 'string' || note.length > 500) return res.status(400).json({ message: 'Note must be 500 characters or fewer.' });
    const request = await StorageRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ message: 'Storage request not found.' });
    const isBuyer = request.buyer.equals(req.user._id);
    const isAdmin = req.user.role === 'admin';
    const facility = await StorageFacility.findById(request.facility);
    const isAgent = Boolean(req.user.isFacilityAgent) && facility?.agents.some(id => id.equals(req.user._id));
    if (!isBuyer && !isAdmin && !isAgent) return res.status(403).json({ message: 'You are not assigned to this storage request.' });

    if (action === 'cancel' && isBuyer && request.status === 'requested') {
      request.status = 'cancelled';
    } else if (action === 'approve' && (isAgent || isAdmin) && request.status === 'requested') {
      const reserved = await StorageFacility.findOneAndUpdate(
        { _id: facility._id, status: 'active', $expr: { $lte: [{ $add: ['$reservedCapacity', request.quantity] }, '$capacity'] } },
        { $inc: { reservedCapacity: request.quantity } }, { new: true }
      );
      if (!reserved) return res.status(409).json({ message: 'The facility no longer has enough available capacity.' });
      request.capacityReserved = true;
      request.status = 'approved';
      request.collectionReference = `OFM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    } else if (action === 'reject' && (isAgent || isAdmin) && request.status === 'requested') {
      request.status = 'rejected';
    } else if (action === 'receive' && (isAgent || isAdmin) && request.status === 'approved') {
      request.status = 'received';
    } else if (action === 'store' && (isAgent || isAdmin) && request.status === 'received') {
      request.status = 'stored';
    } else if (action === 'confirm_payment' && (isAgent || isAdmin) && request.status === 'stored' && request.paymentStatus !== 'confirmed') {
      const paymentReference = note.trim();
      if (paymentReference.length < 4) return res.status(400).json({ message: 'Enter the verified payment receipt or transaction reference (at least 4 characters).' });
      request.paymentStatus = 'confirmed';
      request.paymentReference = paymentReference.slice(0, 120);
      request.paymentConfirmedBy = req.user._id;
      request.paymentConfirmedAt = new Date();
      request.events.push({ status: 'payment_confirmed', note: 'Payment manually checked and confirmed. Reference: ' + paymentReference.slice(0, 120), actor: req.user._id, at: new Date() });
      await request.save();
      await AdminAuditLog.create({
        actor: req.user._id, action: 'storage_payment_confirmed', targetType: 'system', targetId: request._id,
        reason: 'Facility agent or administrator manually confirmed buyer payment.',
        metadata: { entityType: 'storage_request', paymentReference: request.paymentReference, facilityId: String(facility._id) }
      });
      await notify(request.buyer, request, 'Payment confirmed', 'The facility agent has recorded confirmation of your payment.');
      await notify(request.seller, request, 'Payment confirmed', 'The facility agent has recorded confirmation of the buyer payment.');
      return res.json({ request, message: 'Buyer payment confirmation recorded.' });
    } else if (action === 'collect' && (isAgent || isAdmin) && request.status === 'stored' && request.paymentStatus === 'confirmed') {
      request.status = 'collected';
      if (request.capacityReserved) {
        await StorageFacility.updateOne({ _id: facility._id }, { $inc: { reservedCapacity: -request.quantity } });
        request.capacityReserved = false;
      }
    } else if (action === 'collect' && (isAgent || isAdmin) && request.status === 'stored' && request.paymentStatus !== 'confirmed') {
      return res.status(409).json({ message: 'Confirm the buyer payment before releasing the stored goods.' });
    } else {
      return res.status(400).json({ message: 'This action is not available for the current request status or account.' });
    }

    request.events.push({ status: request.status, note: note.trim(), actor: req.user._id, at: new Date() });
    await request.save();
    const messages = {
      approved: 'The facility approved your storage request. Keep the collection reference safe.',
      received: 'The facility has recorded receipt of your produce.',
      stored: 'Your produce is now recorded as stored at the facility.',
      collected: 'The facility has recorded your produce as collected.',
      rejected: 'The facility could not accept this storage request.',
      cancelled: 'Your storage request was cancelled.'
    };
    await notify(request.buyer, request, 'Storage update', messages[request.status] || 'Your storage request has been updated.');
    if (request.status === 'approved' || request.status === 'rejected' || request.status === 'collected') {
      await notify(request.seller, request, 'Storage update', messages[request.status] || 'The storage request has been updated.');
    }
    res.json({ request, message: messages[request.status] || 'Storage request updated.' });
  } catch (error) {
    console.error('Storage request update failed', error);
    res.status(500).json({ message: 'Unable to update storage request.' });
  }
}

module.exports = {
  listFacilities, listManagedFacilities, listMyFacilities, createFacility,
  updateFacility, listRequests, createRequest, updateRequest
};
