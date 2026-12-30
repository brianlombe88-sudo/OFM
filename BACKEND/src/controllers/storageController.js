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

async function auditFacility(actor, action, facility, reason, metadata = {}) {
  try {
    await AdminAuditLog.create({ actor, action, targetType: 'system', targetId: facility?._id || null, reason, metadata: { facilityName: facility?.name, marketName: facility?.marketName, ...metadata } });
  } catch (error) { console.error('Facility audit log failed:', error.message); }
}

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
    const isAdmin = req.user?.role === 'admin';
    const isAgent = req.user?.role === 'agent' && req.user?.isFacilityAgent && req.user?.isActive;
    if (!isAdmin && !isAgent) return res.status(403).json({ message: 'Only an administrator or approved facility agent can register a facility.' });
    const required = ['name', 'marketName', 'province', 'district', 'town', 'address', 'capacityUnit'];
    if (required.some(key => typeof body[key] !== 'string' || !body[key].trim()) ||
        !Number.isFinite(Number(body.capacity)) || Number(body.capacity) <= 0) {
      return res.status(400).json({ message: 'Complete the facility name, market, location, capacity and capacity unit.' });
    }
    let agent = null;
    if (body.agentEmail) {
      if (typeof body.agentEmail !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.agentEmail.trim())) {
        return res.status(400).json({ message: 'Enter a valid facility agent email.' });
      }
      agent = await User.findOne({ email: body.agentEmail.trim().toLowerCase(), isActive: true });
      if (!agent) return res.status(404).json({ message: 'No active OFM account was found for that agent email.' });
      if (agent.role !== 'agent' || !agent.isFacilityAgent) {
        return res.status(400).json({ message: 'Only an OFM-authorised facility agent account can be assigned to a facility.' });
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
      agents: isAgent ? [req.user._id] : (agent ? [agent._id] : []), createdBy: req.user._id, status: isAdmin ? 'active' : 'pending'
    });
    if (agent) {
      agent.isFacilityAgent = true;
      await agent.save();
    }
    await auditFacility(req.user._id, isAdmin ? 'facility_registered_by_admin' : 'facility_submitted_by_agent', facility, isAdmin ? 'Administrator registered and activated a storage facility.' : 'Authorised agent submitted a facility for administrator approval.', { status: facility.status });
    const populated = await StorageFacility.findById(facility._id).populate('agents', 'name email phone role');
    res.status(201).json({ facility: populated, message: isAdmin ? 'Facility registered and activated by the administrator.' : 'Facility submitted for administrator approval. It will not accept storage requests until approved.' });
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
    const facility = await StorageFacility.findByIdAndUpdate(
      req.params.id, { $set: { status: body.status } }, { new: true, runValidators: true }
    ).populate('agents', 'name email phone role');
    if (!facility) return res.status(404).json({ message: 'Facility not found.' });
    await auditFacility(req.user._id, 'facility_status_changed', facility, 'Administrator changed facility approval or operating status.', { status: body.status });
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
    } else if (action === 'dispatch' && (isAgent || isAdmin) && request.status === 'stored') {
      request.status = 'dispatched';
    } else if (action === 'confirm_collection' && isBuyer && ['stored', 'dispatched'].includes(request.status)) {
      request.status = 'collected';
      if (request.capacityReserved) {
        await StorageFacility.updateOne({ _id: facility._id }, { $inc: { reservedCapacity: -request.quantity } });
        request.capacityReserved = false;
      }
    } else if (action === 'collect' && (isAgent || isAdmin) && ['stored', 'dispatched'].includes(request.status)) {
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
      dispatched: 'The facility has recorded that your goods have been dispatched or released.',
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


async function assignFacilityAgent(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid facility id.' });
    const email = typeof req.body?.agentEmail === 'string' ? req.body.agentEmail.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Enter the email address of an authorised facility agent.' });
    const [facility, agent] = await Promise.all([
      StorageFacility.findById(req.params.id),
      User.findOne({ email, role: 'agent', isFacilityAgent: true, isActive: true })
    ]);
    if (!facility) return res.status(404).json({ message: 'Facility not found.' });
    if (!agent) return res.status(404).json({ message: 'No active authorised facility agent was found for that email.' });
    if (!facility.agents.some(id => id.equals(agent._id))) facility.agents.push(agent._id);
    await facility.save();
    await auditFacility(req.user._id, 'facility_agent_assigned', facility, 'Administrator assigned an approved facility agent.', { agentEmail: agent.email });
    const populated = await StorageFacility.findById(facility._id).populate('agents', 'name email phone role');
    res.json({ facility: populated, message: 'Facility agent assigned successfully.' });
  } catch (error) {
    console.error('Facility agent assignment failed:', error.message);
    res.status(500).json({ message: 'Unable to assign the facility agent.' });
  }
}

module.exports = {
  listFacilities, listManagedFacilities, listMyFacilities, createFacility,
  updateFacility, assignFacilityAgent, listRequests, createRequest, updateRequest
};
