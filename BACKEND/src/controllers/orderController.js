const Order = require('../models/Order');
const Transaction = require('../models/Transaction');
const { canTransitionOrderStatus } = require('../services/orderState');
const mongoose = require('mongoose');

const ORDER_UNAVAILABLE_MESSAGE = 'Order placement is unavailable until a verified payment provider is configured.';

const checkout = async (req, res) => {
  return res.status(503).json({ message: ORDER_UNAVAILABLE_MESSAGE });
};

const createOrder = async (req, res) => {
  return res.status(503).json({ message: ORDER_UNAVAILABLE_MESSAGE });
};

const getOrders = async (req, res) => {
  try {
    const { role = 'buyer' } = req.query;
    const filter = role === 'seller' ? { seller: req.user._id } : { buyer: req.user._id };
    
    const orders = await Order.find(filter)
      .populate('buyer', 'name phone')
      .populate('seller', 'name phone')
      .populate('product', 'title price currency images')
      .sort({ createdAt: -1 });
    
    res.json({ orders });
  } catch (error) {
    console.error('List orders failed', error);
    res.status(500).json({ message: 'Unable to load orders' });
  }
};

const getOrder = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order id' });
    }
    const order = await Order.findById(req.params.id)
      .populate('buyer', 'name phone email')
      .populate('seller', 'name phone email rating')
      .populate('product', 'title price currency images unit');
    
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!order.buyer || !order.seller ||
        (!order.buyer._id.equals(req.user._id) && !order.seller._id.equals(req.user._id) && req.user.role !== 'admin')) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const transaction = await Transaction.findOne({ order: order._id });
    res.json({ order, transaction });
  } catch (error) {
    console.error('Get order failed', error);
    res.status(500).json({ message: 'Unable to load order' });
  }
};

const updateOrderStatus = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order id' });
    }
    const status = req.body?.status;
    const order = await Order.findById(req.params.id);
    
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!order.seller.equals(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (typeof status !== 'string' || !canTransitionOrderStatus(order.status, status)) {
      return res.status(400).json({ message: 'Order status transition is not allowed' });
    }

    const updatedOrder = await Order.findOneAndUpdate(
      { _id: order._id, status: order.status },
      { $set: { status } },
      { new: true, runValidators: true }
    );
    if (!updatedOrder) return res.status(409).json({ message: 'Order status changed; reload and try again' });
    
    res.json({ order: updatedOrder, message: `Order status updated to ${status}` });
  } catch (error) {
    console.error('Update order status failed', error);
    res.status(500).json({ message: 'Unable to update order status' });
  }
};

const confirmPayment = async (req, res) => {
  return res.status(503).json({ message: ORDER_UNAVAILABLE_MESSAGE });
};

module.exports = {
  checkout,
  createOrder,
  getOrders,
  getOrder,
  updateOrderStatus,
  confirmPayment
};
