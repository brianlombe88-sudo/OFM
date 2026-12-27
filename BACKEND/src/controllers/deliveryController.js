const DeliveryRequest = require('../models/DeliveryRequest');
const Order = require('../models/Order');
const Notification = require('../models/Notification');
const mongoose = require('mongoose');

const NEXT_DELIVERY_STATUSES = Object.freeze({
  accepted: 'pickedup',
  pickedup: 'intransit',
  intransit: 'delivered'
});

async function notifyOrderParties(order, type, title, message, transporter) {
  if (!order) return;
  const recipients = [order.buyer, order.seller, transporter].filter(Boolean);
  await Promise.all([...new Set(recipients.map(String))].map(user =>
    Notification.create({ user, order: order._id, type, title, message })
  ));
}

async function advanceDelivery(req, deliveryRequestId, nextStatus, proof = {}) {
  if (!mongoose.Types.ObjectId.isValid(deliveryRequestId)) {
    return { status: 400, body: { message: 'Invalid delivery request id' } };
  }
  const currentStatus = Object.keys(NEXT_DELIVERY_STATUSES)
    .find(status => NEXT_DELIVERY_STATUSES[status] === nextStatus);
  if (!currentStatus) {
    return { status: 400, body: { message: 'Delivery status transition is not allowed' } };
  }
  if (nextStatus === 'delivered' && String(proof.receivedBy || '').trim().length < 2) {
    return { status: 400, body: { message: 'Enter the name of the person who received the order.' } };
  }
  if (String(proof.note || '').length > 500) {
    return { status: 400, body: { message: 'Delivery note must be 500 characters or fewer.' } };
  }

  const filter = { _id: deliveryRequestId, status: currentStatus, transporter: req.user._id };
  const existing = await DeliveryRequest.findOne(filter).select('order estimatedFee transporter');
  if (!existing) return { status: 409, body: { message: 'Delivery status changed or this job is not assigned to you. Reload and try again.' } };

  const updates = { status: nextStatus };
  if (nextStatus === 'delivered') {
    if (Number.isFinite(existing.estimatedFee)) updates.actualFee = existing.estimatedFee;
    updates.proofOfDelivery = {
      receivedBy: String(proof.receivedBy).trim(),
      note: String(proof.note || '').trim(),
      confirmedAt: new Date()
    };
  }
  const job = await DeliveryRequest.findOneAndUpdate(
    filter,
    {
      $set: updates,
      $push: { events: { status: nextStatus, note: nextStatus === 'delivered' ? `Received by ${String(proof.receivedBy).trim()}.` : `Delivery status updated to ${nextStatus}.`, actor: req.user._id, at: new Date() } }
    },
    { new: true, runValidators: true }
  );
  if (!job) return { status: 409, body: { message: 'Delivery status changed; reload and try again' } };

  const order = await Order.findById(job.order);
  if (order) {
    order.events.push({
      status: `delivery_${nextStatus}`,
      note: nextStatus === 'delivered'
        ? `Transporter recorded delivery. Received by ${String(proof.receivedBy).trim()}.`
        : `Transporter updated delivery to ${nextStatus}.`,
      actor: req.user._id
    });
    await order.save();
    const message = nextStatus === 'delivered'
      ? 'The transporter has recorded delivery. Please confirm that you received your order.'
      : `Your delivery is now marked ${nextStatus.replace('_', ' ')}.`;
    await notifyOrderParties(order, `delivery_${nextStatus}`, 'Delivery update', message, job.transporter);
  }
  return { status: 200, body: { job } };
}

const getAvailableJobs = async (req, res) => {
  try {
    const { province, district, limit = 20, page = 1 } = req.query;
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
    const safePage = Math.max(1, Number(page) || 1);
    const filter = { status: 'requested' };
    if (province) filter['pickup.province'] = String(province).slice(0, 100);
    if (district) filter['pickup.district'] = String(district).slice(0, 100);

    const [jobs, total] = await Promise.all([
      DeliveryRequest.find(filter)
        .populate({ path: 'order', match: { status: 'shipped' }, select: 'buyer seller product quantity totalAmount currency deliveryAddress' ,
          populate: [{ path: 'buyer', select: 'name phone' }, { path: 'seller', select: 'name phone' }, { path: 'product', select: 'title unit images' }]
        })
        .sort({ createdAt: -1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit),
      DeliveryRequest.countDocuments(filter)
    ]);
    res.json({ jobs: jobs.filter(job => job.order), total });
  } catch (error) {
    console.error('Available delivery jobs failed', error);
    res.status(500).json({ message: 'Unable to load available delivery requests.' });
  }
};

const acceptJob = async (req, res) => {
  try {
    const { deliveryRequestId } = req.body || {};
    if (!mongoose.Types.ObjectId.isValid(deliveryRequestId)) {
      return res.status(400).json({ message: 'Invalid delivery request id' });
    }
    const job = await DeliveryRequest.findOneAndUpdate(
      { _id: deliveryRequestId, status: 'requested', transporter: { $in: [null] } },
      {
        $set: { transporter: req.user._id, status: 'accepted' },
        $push: { events: { status: 'accepted', note: 'Transporter accepted the delivery request.', actor: req.user._id } }
      },
      { new: true, runValidators: true }
    );
    if (!job) return res.status(409).json({ message: 'Job is unavailable or has already been accepted' });

    const order = await Order.findById(job.order);
    if (order) {
      order.events.push({ status: 'delivery_accepted', note: 'A transporter accepted the delivery request.', actor: req.user._id });
      await order.save();
      await notifyOrderParties(order, 'transporter_assigned', 'Transporter assigned', 'A verified OFM transporter has accepted your delivery request.', req.user._id);
    }
    const populated = await DeliveryRequest.findById(job._id)
      .populate({ path: 'order', populate: [{ path: 'buyer', select: 'name phone' }, { path: 'seller', select: 'name phone' }, { path: 'product', select: 'title unit images' }] })
      .populate('transporter', 'name phone rating');
    res.json({ job: populated, message: 'Job accepted' });
  } catch (error) {
    console.error('Accept delivery job failed', error);
    res.status(500).json({ message: 'Unable to accept this delivery request.' });
  }
};

const getMyDeliveries = async (req, res) => {
  try {
    const { status, limit = 20, page = 1 } = req.query;
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
    const safePage = Math.max(1, Number(page) || 1);
    const filter = { transporter: req.user._id };
    if (status) filter.status = status;

    const deliveries = await DeliveryRequest.find(filter)
      .populate({ path: 'order', select: 'buyer seller product quantity totalAmount currency deliveryAddress status',
        populate: [{ path: 'buyer', select: 'name phone' }, { path: 'seller', select: 'name phone' }, { path: 'product', select: 'title unit images' }]
      })
      .populate('transporter', 'name phone rating')
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit);
    res.json({ deliveries: deliveries.filter(delivery => delivery.order) });
  } catch (error) {
    console.error('My deliveries failed', error);
    res.status(500).json({ message: 'Unable to load your assigned deliveries.' });
  }
};

const updateDeliveryStatus = async (req, res) => {
  try {
    const { deliveryRequestId, status, receivedBy, note } = req.body || {};
    const result = await advanceDelivery(req, deliveryRequestId, status, { receivedBy, note });
    if (result.status !== 200) return res.status(result.status).json(result.body);
    return res.json({ ...result.body, message: `Delivery status updated to ${status}` });
  } catch (error) {
    console.error('Update delivery status failed', error);
    res.status(500).json({ message: 'Unable to update delivery status' });
  }
};

const completeDelivery = async (req, res) => {
  try {
    const { deliveryRequestId, receivedBy, note } = req.body || {};
    const result = await advanceDelivery(req, deliveryRequestId, 'delivered', { receivedBy, note });
    if (result.status !== 200) return res.status(result.status).json(result.body);
    return res.json({ ...result.body, message: 'Delivery recorded. The buyer can now confirm receipt.' });
  } catch (error) {
    console.error('Complete delivery failed', error);
    res.status(500).json({ message: 'Unable to complete delivery' });
  }
};

module.exports = {
  getAvailableJobs,
  acceptJob,
  getMyDeliveries,
  updateDeliveryStatus,
  completeDelivery
};
