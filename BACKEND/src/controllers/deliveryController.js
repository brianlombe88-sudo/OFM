const DeliveryRequest = require('../models/DeliveryRequest');
const Order = require('../models/Order');
const mongoose = require('mongoose');

const NEXT_DELIVERY_STATUSES = Object.freeze({
  accepted: 'pickedup',
  pickedup: 'intransit',
  intransit: 'delivered'
});

async function advanceDelivery(req, deliveryRequestId, nextStatus, adminMayAct = true) {
  if (!mongoose.Types.ObjectId.isValid(deliveryRequestId)) {
    return { status: 400, body: { message: 'Invalid delivery request id' } };
  }
  const currentStatus = Object.keys(NEXT_DELIVERY_STATUSES)
    .find(status => NEXT_DELIVERY_STATUSES[status] === nextStatus);
  if (!currentStatus) {
    return { status: 400, body: { message: 'Delivery status transition is not allowed' } };
  }

  const filter = { _id: deliveryRequestId, status: currentStatus };
  if (req.user.role !== 'admin' || !adminMayAct) filter.transporter = req.user._id;
  const existing = await DeliveryRequest.findOne(filter).select('order estimatedFee');
  if (!existing) return { status: 409, body: { message: 'Delivery status changed; reload and try again' } };
  if (nextStatus === 'delivered') {
    const orderIsReady = await Order.exists({ _id: existing.order, status: 'shipped' });
    if (!orderIsReady) {
      return { status: 409, body: { message: 'The order is not ready to be marked delivered' } };
    }
  }

  const updates = { status: nextStatus };
  if (nextStatus === 'delivered') updates.actualFee = existing.estimatedFee;
  const job = await DeliveryRequest.findOneAndUpdate(
    filter,
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!job) return { status: 409, body: { message: 'Delivery status changed; reload and try again' } };

  if (nextStatus === 'delivered') {
    const order = await Order.findOneAndUpdate(
      { _id: job.order, status: 'shipped' },
      { $set: { status: 'delivered' } },
      { new: true, runValidators: true }
    );
    if (!order) {
      try {
        const reverted = await DeliveryRequest.findOneAndUpdate(
          { _id: job._id, status: 'delivered', transporter: job.transporter },
          { $set: { status: 'intransit', actualFee: null } }
        );
        if (!reverted) throw new Error('Delivery state changed before rollback');
      } catch (error) {
        console.error('Delivery/order status rollback failed', error);
        return {
          status: 500,
          body: { message: 'Delivery and order status could not be synchronized; contact support' }
        };
      }
      return { status: 409, body: { message: 'The order is not ready to be marked delivered' } };
    }
  }
  return { status: 200, body: { job } };
}

const getAvailableJobs = async (req, res) => {
  try {
    const { status = 'requested', province, district, limit = 20, page = 1 } = req.query;
    const filter = { status };
    
    if (province) filter['pickup.location.province'] = province;
    if (district) filter['pickup.location.district'] = district;

    const skip = (Number(page) - 1) * Number(limit);
    const jobs = await DeliveryRequest.find(filter)
      .populate('order', 'buyer product quantity')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));
    
    res.json({ jobs, total: await DeliveryRequest.countDocuments(filter) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const acceptJob = async (req, res) => {
  try {
    const { deliveryRequestId } = req.body;
    if (!mongoose.Types.ObjectId.isValid(deliveryRequestId)) {
      return res.status(400).json({ message: 'Invalid delivery request id' });
    }
    const job = await DeliveryRequest.findOneAndUpdate(
      { _id: deliveryRequestId, status: 'requested', transporter: { $in: [null] } },
      { $set: { transporter: req.user._id, status: 'accepted' } },
      { new: true, runValidators: true }
    );
    if (!job) return res.status(409).json({ message: 'Job is unavailable or has already been accepted' });

    res.json({ job, message: 'Job accepted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getMyDeliveries = async (req, res) => {
  try {
    const { status, limit = 20, page = 1 } = req.query;
    const filter = { transporter: req.user._id };
    if (status) filter.status = status;

    const skip = (Number(page) - 1) * Number(limit);
    const deliveries = await DeliveryRequest.find(filter)
      .populate('order', 'buyer seller product quantity totalAmount')
      .populate('transporter', 'name phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));
    
    res.json({ deliveries });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateDeliveryStatus = async (req, res) => {
  try {
    const { deliveryRequestId, status } = req.body;
    const result = await advanceDelivery(req, deliveryRequestId, status);
    if (result.status !== 200) return res.status(result.status).json(result.body);
    return res.json({ ...result.body, message: `Delivery status updated to ${status}` });
  } catch (error) {
    console.error('Update delivery status failed', error);
    res.status(500).json({ message: 'Unable to update delivery status' });
  }
};

const completeDelivery = async (req, res) => {
  try {
    const { deliveryRequestId } = req.body;
    const result = await advanceDelivery(req, deliveryRequestId, 'delivered', false);
    if (result.status !== 200) return res.status(result.status).json(result.body);
    return res.json({ ...result.body, message: 'Delivery completed' });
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
