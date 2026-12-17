const mongoose = require('mongoose');
const AnalyticsEvent = require('../models/AnalyticsEvent');
const Product = require('../models/Product');
const Order = require('../models/Order');

const trackEvent = async (req, res) => {
  try {
    const { type, productId, keyword } = req.body || {};
    if (!['product_view', 'search'].includes(type)) {
      return res.status(400).json({ message: 'Unsupported analytics event' });
    }
    if (type === 'product_view') {
      if (!mongoose.Types.ObjectId.isValid(productId)) return res.status(400).json({ message: 'A valid product is required' });
      const product = await Product.findByIdAndUpdate(productId, { $inc: { views: 1 } }, { new: true }).select('_id seller');
      if (!product) return res.status(404).json({ message: 'Product not found' });
      await AnalyticsEvent.create({ type, product: product._id, seller: product.seller });
    } else {
      const normalized = typeof keyword === 'string' ? keyword.trim().replace(/\s+/g, ' ').slice(0, 100) : '';
      if (normalized.length < 2) return res.status(400).json({ message: 'Search keyword is too short' });
      await AnalyticsEvent.create({ type, keyword: normalized.toLowerCase() });
    }
    return res.status(202).json({ accepted: true });
  } catch (error) {
    console.error('Track analytics event failed', error);
    return res.status(500).json({ message: 'Unable to record marketplace activity' });
  }
};

const getSellerAnalytics = async (req, res) => {
  try {
    if (!['farmer', 'marketeer', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Seller access required' });
    }
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const sellerId = req.user._id;
    const [products, searches, revenue] = await Promise.all([
      Product.find({ seller: sellerId }).select('title views quantity unit price currency isPaused').sort({ views: -1 }),
      AnalyticsEvent.aggregate([
        { $match: { type: 'search', createdAt: { $gte: since }, keyword: { $type: 'string' } } },
        { $group: { _id: '$keyword', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 }
      ]),
      Order.aggregate([
        { $match: { seller: sellerId, status: 'delivered', createdAt: { $gte: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000) } } },
        { $group: { _id: { month: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, currency: '$currency' }, revenue: { $sum: '$subtotal' }, orders: { $sum: 1 } } },
        { $sort: { '_id.month': 1 } }
      ])
    ]);
    res.json({
      periodDays: 30,
      viewsByProduct: products.map(product => ({ id: product._id, title: product.title, views: product.views || 0 })),
      topSearches: searches.map(item => ({ keyword: item._id, searches: item.count })),
      lowStock: products.filter(product => Number(product.quantity) <= 5 && !product.isPaused).map(product => ({ id: product._id, title: product.title, quantity: product.quantity, unit: product.unit })),
      revenueTrend: revenue.map(item => ({ month: item._id.month, currency: item._id.currency, revenue: item.revenue, orders: item.orders }))
    });
  } catch (error) {
    console.error('Get seller analytics failed', error);
    res.status(500).json({ message: 'Unable to load seller analytics' });
  }
};

module.exports = { trackEvent, getSellerAnalytics };
