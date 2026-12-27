const Review = require('../models/Review');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const DeliveryRequest = require('../models/DeliveryRequest');

const createReview = async (req, res) => {
  try {
    const { orderId, rating, comment = '', type = 'product', tags = [] } = req.body || {};
    if (!['product', 'seller', 'transporter'].includes(type)) return res.status(400).json({ message: 'Review type is not supported' });
    const score = Number(rating);
    if (!Number.isInteger(score) || score < 1 || score > 5) return res.status(400).json({ message: 'Choose a rating from 1 to 5.' });
    if (String(comment).length > 1000) return res.status(400).json({ message: 'Review comment must be 1,000 characters or fewer.' });

    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!order.buyer.equals(req.user._id)) return res.status(403).json({ message: 'Only the buyer can review this order.' });
    if (order.status !== 'delivered') return res.status(400).json({ message: 'Reviews are available after the buyer confirms receipt.' });

    let reviewee = order.seller;
    if (type === 'transporter') {
      const delivery = await DeliveryRequest.findOne({ order: order._id, status: 'delivered', transporter: { $ne: null } });
      if (!delivery?.transporter) return res.status(400).json({ message: 'This order has no completed transporter delivery to review.' });
      reviewee = delivery.transporter;
    }

    const existing = await Review.findOne({ order: orderId, reviewer: req.user._id, type });
    if (existing) return res.status(409).json({ message: 'You have already submitted this type of review for the order.' });

    const review = await Review.create({
      order: orderId,
      product: order.product,
      reviewer: req.user._id,
      reviewee,
      rating: score,
      comment: String(comment).trim(),
      tags: Array.isArray(tags) ? tags.filter(tag => ['Fresh produce', 'Fast delivery', 'Accurate weight', 'Good communication', 'Fair price'].includes(tag)).slice(0, 5) : [],
      type
    });

    if (type === 'product') {
      const allReviews = await Review.find({ product: order.product, type: 'product' });
      const avgRating = allReviews.reduce((sum, item) => sum + item.rating, 0) / allReviews.length;
      await Product.findByIdAndUpdate(order.product, { rating: avgRating, reviewCount: allReviews.length });
    } else {
      const allReviews = await Review.find({ reviewee, type });
      const avgRating = allReviews.reduce((sum, item) => sum + item.rating, 0) / allReviews.length;
      await User.findByIdAndUpdate(reviewee, { rating: avgRating });
    }

    res.status(201).json({ review, message: 'Review created' });
  } catch (error) {
    console.error('Create review failed', error);
    res.status(500).json({ message: 'Unable to create this review.' });
  }
};

const getProductReviews = async (req, res) => {
  try {
    const { productId, limit = 20, page = 1 } = req.query;
    
    const skip = (Number(page) - 1) * Number(limit);
    const reviews = await Review.find({ product: productId, type: 'product' })
      .populate('reviewer', 'name profilePhoto')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));
    
    const total = await Review.countDocuments({ product: productId, type: 'product' });
    res.json({ reviews, total, pages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getUserReviews = async (req, res) => {
  try {
    const { userId, limit = 20, page = 1 } = req.query;
    
    const skip = (Number(page) - 1) * Number(limit);
    const reviews = await Review.find({ reviewee: userId })
      .populate('reviewer', 'name profilePhoto')
      .populate('product', 'title')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));
    
    const total = await Review.countDocuments({ reviewee: userId });
    const avgRating = reviews.length > 0 
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : 0;
    
    res.json({ reviews, total, avgRating, pages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createReview,
  getProductReviews,
  getUserReviews
};
