const Order = require('../models/Order');
const Transaction = require('../models/Transaction');
const Product = require('../models/Product');
const Notification = require('../models/Notification');
const Dispute = require('../models/Dispute');
const DeliveryRequest = require('../models/DeliveryRequest');
const { canTransitionOrderStatus } = require('../services/orderState');
const { calculateOrderTotals } = require('../services/commissionService');
const mongoose = require('mongoose');
const crypto = require('crypto');

const ORDER_UNAVAILABLE_MESSAGE = 'Online payment is unavailable until a verified payment provider is configured. You can still place an order request using an available cash payment method.';

async function notify(user, order, type, title, message) {
  if (!user) return;
  await Notification.create({ user, order: order?._id, type, title, message });
}

function validQuantity(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 &&
    Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;
}

async function buildOrder({ buyer, item, deliveryMethod, deliveryAddress, paymentMethod }) {
  if (!mongoose.Types.ObjectId.isValid(item?.productId) || !validQuantity(item?.quantity)) {
    const error = new Error('Each order item needs a valid product and quantity.');
    error.statusCode = 400; throw error;
  }
  const product = await Product.findById(item.productId);
  if (!product || product.isPaused || product.isSoldOut || product.quantity < item.quantity ||
      item.quantity < (product.minQuantity || 1) || product.seller.equals(buyer._id)) {
    const error = new Error('A selected product is unavailable or its quantity is no longer in stock.');
    error.statusCode = 400; throw error;
  }
  if (!['farmer', 'marketeer'].includes((await require('../models/User').findById(product.seller).select('role'))?.role)) {
    const error = new Error('This seller cannot currently receive marketplace orders.');
    error.statusCode = 400; throw error;
  }
  if (deliveryMethod === 'delivery' && !deliveryAddress?.trim()) {
    const error = new Error('A delivery address is required for delivery orders.');
    error.statusCode = 400; throw error;
  }
  if (!['pickup', 'delivery'].includes(deliveryMethod)) {
    const error = new Error('Choose pickup or delivery.');
    error.statusCode = 400; throw error;
  }
  if (!['cash_on_pickup', 'cash_on_delivery'].includes(paymentMethod)) {
    const error = new Error(ORDER_UNAVAILABLE_MESSAGE);
    error.statusCode = 503; throw error;
  }
  const currency = product.currency;
  const deliveryFee = 0; // A transporter quote is required before any delivery fee is charged.
  const totals = calculateOrderTotals(product.price, item.quantity, deliveryFee, currency);
  const order = await Order.create({
    buyer: buyer._id, seller: product.seller, product: product._id,
    productSnapshot: { title: product.title, unit: product.unit, image: product.images?.[0] || '' },
    quantity: item.quantity, productPrice: product.price, currency,
    subtotal: totals.subtotal, platformFee: totals.platformFee, deliveryFee,
    totalAmount: totals.totalAmount, deliveryMethod,
    deliveryAddress: deliveryMethod === 'delivery' ? deliveryAddress.trim() : '',
    paymentMethod, paymentStatus: 'unpaid', status: 'pending',
    receiptNumber: `OFM-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    events: [{ status: 'pending', note: 'Order request placed; payment has not been collected.', actor: buyer._id }]
  });
  await notify(product.seller, order, 'order_created', 'New order request', `A buyer requested ${item.quantity} ${product.unit || 'units'} of ${product.title}.`);
  return order;
}

const checkout = async (req, res) => {
  try {
    const { items, deliveryMethod = 'pickup', deliveryAddress = '', paymentMethod = 'cash_on_pickup' } = req.body || {};
    if (!Array.isArray(items) || !items.length || items.length > 30) {
      return res.status(400).json({ message: 'Add between 1 and 30 valid items to checkout.' });
    }
    const orders = [];
    for (const item of items) {
      orders.push(await buildOrder({ buyer: req.user, item, deliveryMethod, deliveryAddress, paymentMethod }));
    }
    res.status(201).json({ orders, message: 'Order requests placed. Payment is still outstanding; follow each order for seller confirmation.' });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message || 'Checkout failed.' });
  }
};

const createOrder = async (req, res) => {
  try {
    const order = await buildOrder({
      buyer: req.user, item: { productId: req.body?.productId, quantity: req.body?.quantity },
      deliveryMethod: req.body?.deliveryMethod || 'pickup',
      deliveryAddress: req.body?.deliveryAddress || '',
      paymentMethod: req.body?.paymentMethod || 'cash_on_pickup'
    });
    res.status(201).json({ order, message: 'Order request placed. Payment has not been collected.' });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message || 'Order could not be placed.' });
  }
};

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
    res.json({ orders });
  } catch (error) {
    console.error('List orders failed', error);
    res.status(500).json({ message: 'Unable to load orders' });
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
    const [transaction, dispute] = await Promise.all([
      Transaction.findOne({ order: order._id }),
      Dispute.findOne({ order: order._id })
    ]);
    res.json({ order, transaction, dispute });
  } catch (error) {
    console.error('Get order failed', error);
    res.status(500).json({ message: 'Unable to load order' });
  }
};

const updateOrderStatus = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid order id' });
    const { status, note = '' } = req.body || {};
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    const isSeller = order.seller.equals(req.user._id);
    if (!isSeller && req.user.role !== 'admin') return res.status(403).json({ message: 'Only the seller can update fulfilment.' });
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

    if (status === 'shipped' && updated.deliveryMethod === 'delivery') {
      try {
        let job = await DeliveryRequest.findOne({ order: updated._id, status: { $ne: 'cancelled' } });
        if (!job) {
          const product = await Product.findById(updated.product).select('location');
          const location = product?.location || {};
          const pickupParts = [location.town, location.district, location.province].filter(Boolean);
          const pickupLabel = pickupParts.join(', ') || 'Seller pickup location';
          job = await DeliveryRequest.create({
            order: updated._id,
            pickup: {
              location: pickupLabel,
              address: pickupLabel,
              province: location.province || '',
              district: location.district || '',
              town: location.town || ''
            },
            dropoff: {
              location: updated.deliveryAddress,
              address: updated.deliveryAddress
            },
            status: 'requested',
            events: [{ status: 'requested', note: 'Seller dispatched the order; it is available to verified transporters.', actor: req.user._id }]
          });
        }
        updated.deliveryRequest = job._id;
        await updated.save();
        await notify(updated.buyer, updated, 'delivery_requested', 'Transporter requested', 'Your order has been dispatched and is now available to verified OFM transporters.');
      } catch (deliveryError) {
        console.error('Create delivery request failed', deliveryError);
        await DeliveryRequest.deleteOne({ order: updated._id, status: 'requested', transporter: { $exists: false } }).catch(() => {});
        await Order.findOneAndUpdate(
          { _id: updated._id, status: 'shipped' },
          { $set: { status: 'ready', deliveryRequest: null }, $pull: { events: { status: 'shipped', actor: req.user._id } } }
        ).catch(() => {});
        return res.status(500).json({ message: 'The delivery request could not be created. The order has been returned to ready status; please try dispatching again.' });
      }
    }

    await notify(updated.buyer, updated, 'order_status', 'Order update', `Your order is now ${status.replace('_', ' ')}.`);
    res.json({ order: updated, message: status === 'shipped' ? 'Order dispatched and delivery request created.' : `Order updated to ${status}.` });
  } catch (error) {
    console.error('Update order status failed', error);
    res.status(500).json({ message: 'Unable to update order status' });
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
      if (order.status !== 'shipped' || !order.deliveryRequest) {
        return res.status(400).json({ message: 'The order has not been dispatched yet.' });
      }
      const delivery = await DeliveryRequest.findOne({ _id: order.deliveryRequest, status: 'delivered' });
      if (!delivery) return res.status(400).json({ message: 'The transporter must record delivery before you can confirm receipt.' });
    }
    if (!['ready', 'shipped'].includes(order.status)) return res.status(400).json({ message: 'This order is not ready for receipt confirmation.' });
    order.status = 'delivered';
    order.deliveredAt = new Date();
    order.events.push({ status: 'delivered', note: 'Buyer confirmed receipt of produce.', actor: req.user._id });
    await order.save();
    await notify(order.seller, order, 'delivery_confirmed', 'Delivery confirmed', 'The buyer confirmed receipt of the order.');
    if (order.deliveryRequest) {
      const delivery = await DeliveryRequest.findById(order.deliveryRequest).select('transporter');
      if (delivery?.transporter) await notify(delivery.transporter, order, 'delivery_confirmed', 'Receipt confirmed', 'The buyer confirmed receipt of the delivery.');
    }
    res.json({ order, message: 'Receipt confirmed.' });
  } catch (error) {
    console.error('Confirm delivery failed', error);
    res.status(500).json({ message: 'Unable to confirm delivery.' });
  }
};

const openDispute = async (req, res) => {
  try {
    const { reason, description = '' } = req.body || {};
    if (!['missing_items', 'damaged_goods', 'incorrect_quantity', 'not_received', 'other'].includes(reason)) {
      return res.status(400).json({ message: 'Choose a valid dispute reason.' });
    }
    if (String(description).trim().length > 1500) return res.status(400).json({ message: 'Description is too long.' });
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (!order.buyer.equals(req.user._id)) return res.status(403).json({ message: 'Only the buyer can open a dispute.' });
    if (order.status === 'cancelled') return res.status(400).json({ message: 'Cancelled orders cannot be disputed.' });
    const existing = await Dispute.findOne({ order: order._id });
    if (existing) return res.status(409).json({ message: 'A dispute already exists for this order.', dispute: existing });
    const dispute = await Dispute.create({ order: order._id, buyer: order.buyer, seller: order.seller, reason, description: String(description).trim() });
    await notify(order.seller, order, 'dispute_opened', 'Order dispute opened', 'The buyer has raised an issue with this order.');
    res.status(201).json({ dispute, message: 'Dispute submitted for review.' });
  } catch (error) {
    res.status(500).json({ message: 'Unable to submit dispute.' });
  }
};

const confirmPayment = async (req, res) => res.status(503).json({ message: ORDER_UNAVAILABLE_MESSAGE });

module.exports = { checkout, createOrder, getOrders, getOrder, updateOrderStatus, confirmPayment, confirmDelivery, openDispute };
