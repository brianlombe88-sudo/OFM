const Order = require('../models/Order');
const Transaction = require('../models/Transaction');
const Product = require('../models/Product');
const DeliveryRequest = require('../models/DeliveryRequest');
const { canTransitionOrderStatus } = require('../services/orderState');
const mongoose = require('mongoose');

const ORDER_UNAVAILABLE_MESSAGE = 'Order placement is unavailable until a verified payment provider is configured.';

const checkout = async (req, res) => res.status(503).json({ message: ORDER_UNAVAILABLE_MESSAGE });
const createOrder = async (req, res) => res.status(503).json({ message: ORDER_UNAVAILABLE_MESSAGE });

const getOrders = async (req, res) => {
  try {
    const role = req.query.role === 'seller' ? 'seller' : 'buyer';
    const filter = role === 'seller' ? { seller: req.user._id } : { buyer: req.user._id };
    const orders = await Order.find(filter)
      .populate('buyer', 'name phone')
      .populate('seller', 'name phone')
      .populate('product', 'title price currency images unit')
      .populate({ path: 'deliveryRequest', populate: { path: 'transporter', select: 'name phone rating' } })
      .sort({ createdAt: -1 }).limit(100);
    return res.json({ orders });
  } catch (error) {
    console.error('List orders failed', error);
    return res.status(500).json({ message: 'Unable to load orders' });
  }
};

const getOrder = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid order id' });
    const order = await Order.findById(req.params.id)
      .populate('buyer', 'name phone email')
      .populate('seller', 'name phone email rating')
      .populate('product', 'title price currency images unit location')
      .populate({ path: 'deliveryRequest', populate: { path: 'transporter', select: 'name phone rating' } });
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!order.buyer._id.equals(req.user._id) && !order.seller._id.equals(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }
    const transaction = await Transaction.findOne({ order: order._id });
    return res.json({ order, transaction });
  } catch (error) {
    console.error('Get order failed', error);
    return res.status(500).json({ message: 'Unable to load order' });
  }
};

const updateOrderStatus = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid order id' });
    const { status, note = '' } = req.body || {};
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!order.seller.equals(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ message: 'Only the seller can update fulfilment.' });
    if (!['processing', 'ready', 'shipped', 'cancelled'].includes(status) || !canTransitionOrderStatus(order.status, status)) {
      return res.status(400).json({ message: 'This order status transition is not allowed.' });
    }
    if (status === 'shipped' && order.deliveryMethod !== 'delivery') {
      return res.status(400).json({ message: 'Only delivery orders can be dispatched to a transporter.' });
    }
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, status: order.status },
      { $set: { status }, $push: { events: { status, note: String(note).slice(0, 500), actor: req.user._id, at: new Date() } } },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(409).json({ message: 'Order changed; refresh and try again.' });

    if (status === 'shipped') {
      try {
        let job = await DeliveryRequest.findOne({ order: updated._id, status: { $ne: 'cancelled' } });
        if (!job) {
          const product = await Product.findById(updated.product).select('location');
          const location = product?.location || {};
          const pickupLabel = [location.town, location.district, location.province].filter(Boolean).join(', ') || 'Seller pickup location';
          job = await DeliveryRequest.create({
            order: updated._id,
            pickup: { location: pickupLabel, address: pickupLabel, province: location.province || '', district: location.district || '', town: location.town || '' },
            dropoff: { location: updated.deliveryAddress || '', address: updated.deliveryAddress || '' },
            status: 'requested',
            events: [{ status: 'requested', note: 'Order dispatched and made available to verified transporters.', actor: req.user._id }]
          });
        }
        updated.deliveryRequest = job._id;
        await updated.save();
      } catch (deliveryError) {
        console.error('Create delivery request failed', deliveryError);
        await Order.findOneAndUpdate(
          { _id: updated._id, status: 'shipped' },
          { $set: { status: 'ready', deliveryRequest: null }, $pull: { events: { status: 'shipped', actor: req.user._id } } }
        ).catch(() => {});
        return res.status(500).json({ message: 'Delivery request could not be created. The order was returned to ready status.' });
      }
    }
    return res.json({ order: updated, message: status === 'shipped' ? 'Order dispatched and delivery request created.' : `Order updated to ${status}.` });
  } catch (error) {
    console.error('Update order status failed', error);
    return res.status(500).json({ message: 'Unable to update order status' });
  }
};

const confirmDelivery = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid order id' });
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!order.buyer.equals(req.user._id)) return res.status(403).json({ message: 'Only the buyer can confirm receipt.' });
    if (order.deliveryMethod === 'pickup' && order.status !== 'ready') {
      return res.status(400).json({ message: 'The seller must mark the order ready for pickup first.' });
    }
    if (order.deliveryMethod === 'delivery') {
      if (order.status !== 'shipped' || !order.deliveryRequest) return res.status(400).json({ message: 'The order has not been dispatched yet.' });
      const job = await DeliveryRequest.findOne({ _id: order.deliveryRequest, status: 'delivered' });
      if (!job) return res.status(400).json({ message: 'The transporter must record delivery before you confirm receipt.' });
    }
    if (!['ready', 'shipped'].includes(order.status)) return res.status(400).json({ message: 'This order is not ready for receipt confirmation.' });
    const previousStatus = order.status;
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, status: previousStatus },
      { $set: { status: 'delivered', deliveredAt: new Date() }, $push: { events: { status: 'delivered', note: 'Buyer confirmed receipt.', actor: req.user._id } } },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(409).json({ message: 'Order changed; refresh and try again.' });
    return res.json({ order: updated, message: 'Receipt confirmed.' });
  } catch (error) {
    console.error('Confirm delivery failed', error);
    return res.status(500).json({ message: 'Unable to confirm delivery.' });
  }
};

const confirmPayment = async (req, res) => res.status(503).json({ message: ORDER_UNAVAILABLE_MESSAGE });

module.exports = { checkout, createOrder, getOrders, getOrder, updateOrderStatus, confirmPayment, confirmDelivery };
