const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const AnalyticsEvent = require('../models/AnalyticsEvent');
const { buildCategorySignals } = require('../services/intelligenceMetrics');

const getAdminIntelligence = async (req, res) => {
  try {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const activeListingFilter = {
      isPaused: { $ne: true },
      isSoldOut: { $ne: true },
      quantity: { $gt: 0 }
    };

    const [
      topSearches,
      topViewedListings,
      orderStatuses,
      categoryDemand,
      categorySupply,
      newUsers,
      newListings,
      orders30d,
      activeListings,
      lowStockListings
    ] = await Promise.all([
      AnalyticsEvent.aggregate([
        { $match: { type: 'search', createdAt: { $gte: since }, keyword: { $type: 'string' } } },
        { $group: { _id: '$keyword', searches: { $sum: 1 } } },
        { $sort: { searches: -1 } },
        { $limit: 8 }
      ]),
      Product.find({ views: { $gt: 0 } })
        .select('title category views currency price unit')
        .sort({ views: -1 })
        .limit(8)
        .lean(),
      Order.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]),
      Order.aggregate([
        { $match: { createdAt: { $gte: since }, status: { $ne: 'cancelled' } } },
        { $lookup: { from: Product.collection.name, localField: 'product', foreignField: '_id', as: 'productInfo' } },
        { $unwind: '$productInfo' },
        { $group: { _id: { $ifNull: ['$productInfo.category', 'Other'] }, orders: { $sum: 1 } } }
      ]),
      Product.aggregate([
        { $match: activeListingFilter },
        { $group: { _id: { $ifNull: ['$category', 'Other'] }, listings: { $sum: 1 } } }
      ]),
      User.countDocuments({ createdAt: { $gte: since } }),
      Product.countDocuments({ createdAt: { $gte: since } }),
      Order.countDocuments({ createdAt: { $gte: since } }),
      Product.countDocuments(activeListingFilter),
      Product.countDocuments({ ...activeListingFilter, quantity: { $lte: 5 } })
    ]);

    return res.json({
      periodDays: 30,
      summary: {
        newUsers,
        newListings,
        orders: orders30d,
        activeListings,
        lowStockListings
      },
      topSearches: topSearches.map(item => ({ keyword: item._id, searches: item.searches })),
      topViewedListings: topViewedListings.map(item => ({
        id: item._id,
        title: item.title,
        category: item.category || 'Other',
        views: Number(item.views) || 0,
        price: item.price,
        currency: item.currency,
        unit: item.unit
      })),
      orderStatuses: orderStatuses.map(item => ({ status: item._id, count: item.count })),
      categorySignals: buildCategorySignals(categoryDemand, categorySupply),
      dataNote: 'Activity signals from OFM records in the last 30 days. Orders are not proof of completed sales; listing counts describe current active supply.'
    });
  } catch (error) {
    console.error('Get admin intelligence failed', error);
    return res.status(500).json({ message: 'Unable to load marketplace intelligence' });
  }
};

module.exports = { getAdminIntelligence };
