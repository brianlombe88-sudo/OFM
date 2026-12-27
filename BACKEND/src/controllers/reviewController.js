const Review = require('../models/Review');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const DeliveryRequest = require('../models/DeliveryRequest');

const createReview = async (req, res) => {
  try {
    const { orderId, rating, comment = '', type = 'product', tags = [] } = req.body || {};
    if (!mongooseId(orderId)) return res.status(400).json({ message: 'Invalid order id' });
    if (!['product', 'seller', 'transporter'].includes(type)) return res.status(400).json({ message: 'Review type is not supported' });
    if (!Number.isInteger(Number(rating)) || Number(rating) < 1 || Number(rating) > 5) return res.status(400).json({ message: 'Rating must be between 1 and 5.' });
    if (String(comment).length > 1000) return res.status(400).json({ message: 'Review comment is too long.' });
    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!order.buyer.equals(req.user._id)) return res.status(403).json({ message: 'Only the buyer can review this order.' });
    if (order.status !== 'delivered') return res.status(400).json({ message: 'Reviews are available after receipt is confirmed.' });
    let reviewee = order.seller;
    if (type === 'transporter') {
      const delivery = order.deliveryRequest ? await DeliveryRequest.findById(order.deliveryRequest).select('transporter status') : null;
      if (!delivery || delivery.status !== 'delivered' || !delivery.transporter) return res.status(400).json({ message: 'This order has no completed transporter delivery to review.' });
      reviewee = delivery.transporter;
    }
    const existing = await Review.findOne({ order: orderId, reviewer: req.user._id, type });
    if (existing) return res.status(409).json({ message: 'You have already submitted this review.' });
    const review = await Review.create({
      order: orderId, product: order.product, reviewer: req.user._id, reviewee,
      rating: Number(rating), comment: String(comment).trim(),
      tags: Array.isArray(tags) ? tags.filter(tag => ['Fresh produce', 'Fast delivery', 'Accurate weight', 'Good communication', 'Fair price'].includes(tag)).slice(0, 5) : [],
      type
    });
    if (type === 'product') {
      const all = await Review.find({ product: order.product, type: 'product' }).select('rating');
      const avg = all.reduce((sum, item) => sum + item.rating, 0) / all.length;
      await Product.findByIdAndUpdate(order.product, { rating: avg, reviewCount: all.length });
    } else {
      const all = await Review.find({ reviewee, type }).select('rating');
      const avg = all.reduce((sum, item) => sum + item.rating, 0) / all.length;
      await User.findByIdAndUpdate(reviewee, { rating: avg });
    }
    return res.status(201).json({ review, message: 'Review created' });
  } catch (error) {
    console.error('Create review failed', error);
    return res.status(500).json({ message: 'Unable to create review' });
  }
};

function mongooseId(value) {
  return require('mongoose').Types.ObjectId.isValid(value);
}

const getProductReviews = async (req, res) => {
  try {
    const { productId, limit = 20, page = 1 } = req.query;
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
    const safePage = Math.max(1, Number(page) || 1);
    const filter = { product: productId, type: 'product' };
    const [reviews, total] = await Promise.all([
      Review.find(filter).populate('reviewer', 'name profilePhoto').sort({ createdAt: -1 }).skip((safePage - 1) * safeLimit).limit(safeLimit),
      Review.countDocuments(filter)
    ]);
    return res.json({ reviews, total, pages: Math.ceil(total / safeLimit) });
  } catch (error) { return res.status(500).json({ message: 'Unable to load product reviews' }); }
};

const getUserReviews = async (req, res) => {
  try {
    const { userId, limit = 20, page = 1 } = req.query;
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
    const safePage = Math.max(1, Number(page) || 1);
    const filter = { reviewee: userId };
    const [reviews, total, aggregate] = await Promise.all([
      Review.find(filter).populate('reviewer', 'name profilePhoto').populate('product', 'title').sort({ createdAt: -1 }).skip((safePage - 1) * safeLimit).limit(safeLimit),
      Review.countDocuments(filter),
      Review.aggregate([{ $match: { reviewee: require('mongoose').Types.ObjectId.createFromHexString(String(userId)) } }, { $group: { _id: null, avg: { $avg: '$rating' } } }])
    ]);
    return res.json({ reviews, total, avgRating: aggregate[0]?.avg ? Number(aggregate[0].avg.toFixed(1)) : 0, pages: Math.ceil(total / safeLimit) });
  } catch (error) { return res.status(500).json({ message: 'Unable to load user reviews' }); }
};

module.exports = { createReview, getProductReviews, getUserReviews };
