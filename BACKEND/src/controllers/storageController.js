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
    const facilities = await StorageFacility.find({ agents: req.user._id, status: 'active' })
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
        !Number.isFinite(Number(body.capacity)) || Number(body.capacity) <= 0 ||
        Number(body.capacity) > 100000000) {
      return res.status(400).json({ message: 'Complete the facility name, market, location, capacity and capacity unit.' });
    }

    let agent = null;
    if (body.agentEmail) {
      if (typeof body.agentEmail !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.agentEmail.trim())) {
        return res.status(400).json({ message: 'Enter a valid approved facility agent email.' });
      }
      agent = await User.findOne({
        email: body.agentEmail.trim().toLowerCase(),
        role: 'agent',
        isActive: true,
        isFacilityAgent: true,
        agentApprovalStatus: 'approved'
      });
      if (!agent) {
        return res.status(404).json({ message: 'No active, administrator-approved OFM agent was found for that email.' });
      }
    }

    const facility = await StorageFacility.create({
      name: body.name.trim(),
      marketName: body.marketName.trim(),
      location: {
        province: body.province.trim(),
        district: body.district.trim(),
        town: body.town.trim(),
        address: body.address.trim()
      },
      contactPhone: String(body.contactPhone || '').trim(),
      capacity: Number(body.capacity),
      capacityUnit: body.capacityUnit.trim(),
      agents: agent ? [agent._id] : [],
      createdBy: req.user._id,
      status: 'active'
    });

    await AdminAuditLog.create({
      actor: req.user._id,
      action: 'storage_facility_created',
      targetType: 'system',
      targetId: facility._id,
      reason: 'Administrator registered a facility after site and capacity verification.',
      metadata: { name: facility.name, marketName: facility.marketName, assignedAgent: agent?.email || null, status: 'active' }
    });

    const populated = await StorageFacility.findById(facility._id).populate('agents', 'name email phone role');
    return res.status(201).json({
      facility: populated,
      message: 'Facility registered and activated. It is now available to buyers.'
    });
  } catch (error) {
    if (error.name === 'ValidationError') return res.status(400).json({ message: 'Facility details are invalid.' });
    console.error('Facility registration failed:', error.message);
    return res.status(500).json({ message: 'Unable to register facility.' });
  }
}

async function updateFacility(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid facility id.' });
    }
    const body = req.body || {};
    const hasStatusChange = typeof body.status === 'string';
    const hasAgentChange = (typeof body.agentEmail === 'string' && body.agentEmail.trim().length > 0) || body.removeAgent === true;
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';

    if ((!hasStatusChange && !hasAgentChange) ||
        (hasStatusChange && !['pending', 'active', 'suspended'].includes(body.status)) ||
        reason.length < 8 || reason.length > 1000) {
      return res.status(400).json({ message: 'Choose a valid facility change and provide an audit reason of at least 8 characters.' });
    }

    const facility = await StorageFacility.findById(req.params.id);
    if (!facility) return res.status(404).json({ message: 'Facility not found.' });

    let assignedAgent = null;
    if (typeof body.agentEmail === 'string' && body.agentEmail.trim()) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.agentEmail.trim())) {
        return res.status(400).json({ message: 'Enter a valid approved facility agent email.' });
      }
      assignedAgent = await User.findOne({
        email: body.agentEmail.trim().toLowerCase(),
        role: 'agent',
        isActive: true,
        isFacilityAgent: true,
        agentApprovalStatus: 'approved'
      });
      if (!assignedAgent) {
        return res.status(404).json({ message: 'No active, administrator-approved OFM agent was found for that email.' });
      }
      facility.agents = [assignedAgent._id];
    } else if (body.removeAgent === true) {
      facility.agents = [];
    }
    if (hasStatusChange) facility.status = body.status;

    await facility.save();
    const actions = [];
    if (hasStatusChange) actions.push('status_' + body.status);
    if (typeof body.agentEmail === 'string' && body.agentEmail.trim()) actions.push('agent_assigned');
    if (body.removeAgent === true) actions.push('agent_unassigned');

    await AdminAuditLog.create({
      actor: req.user._id,
      action: 'storage_facility_updated',
      targetType: 'system',
      targetId: facility._id,
      reason,
      metadata: {
        changes: actions,
        status: facility.status,
        assignedAgent: assignedAgent?.email || null
      }
    });

    const populated = await StorageFacility.findById(facility._id).populate('agents', 'name email phone role');
    return res.json({ facility: populated, message: 'Facility record updated successfully.' });
  } catch (error) {
    console.error('Facility update failed:', error.message);
    return res.status(500).json({ message: 'Unable to update facility.' });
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
    } else if (action === 'collect' && (isAgent || isAdmin) && request.status === 'stored') {
      request.status = 'collected';
      if (request.capacityReserved) {
        await StorageFacility.updateOne({ _id: facility._id }, { $inc: { reservedCapacity: -request.quantity } });
        request.capacityReserved = false;
      }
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
