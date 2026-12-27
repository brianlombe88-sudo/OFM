const express = require('express');
const router = express.Router();
const Product = require('../models/Product');

// This endpoint summarizes active OFM asking prices. It does not claim to
// represent independently verified wholesale or official market prices.
router.get('/', async (req, res) => {
  try {
    const match = { isSoldOut: false, isPaused: { $ne: true }, price: { $gt: 0 } };
    if (req.query.province) match['location.province'] = String(req.query.province).slice(0, 80);
    if (req.query.category) match.category = String(req.query.category).slice(0, 80);
    if (req.query.currency) match.currency = String(req.query.currency).toUpperCase();

    const prices = await Product.aggregate([
      { $match: match },
      { $group: {
        _id: {
          category: { $ifNull: ['$category', 'Other'] },
          province: { $ifNull: ['$location.province', 'Not specified'] },
          currency: { $ifNull: ['$currency', 'NGN'] },
          unit: { $ifNull: ['$unit', 'unit'] }
        },
        listingCount: { $sum: 1 },
        lowest: { $min: '$price' },
        highest: { $max: '$price' },
        average: { $avg: '$price' },
        latestListing: { $max: '$createdAt' }
      } },
      { $sort: { '_id.province': 1, '_id.category': 1, '_id.currency': 1 } },
      { $limit: 250 }
    ]);

    const provinces = await Product.distinct('location.province', { isSoldOut: false, isPaused: { $ne: true } });
    const categories = await Product.distinct('category', { isSoldOut: false, isPaused: { $ne: true } });
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    res.json({
      source: 'OFM active seller listings',
      priceType: 'asking_prices',
      disclaimer: 'These are asking prices from active OFM listings, not verified market transaction prices or official market quotations.',
      updatedAt: new Date().toISOString(),
      prices: prices.map(row => ({
        category: row._id.category,
        province: row._id.province,
        currency: row._id.currency,
        unit: row._id.unit,
        listingCount: row.listingCount,
        lowest: Math.round(row.lowest * 100) / 100,
        average: Math.round(row.average * 100) / 100,
        highest: Math.round(row.highest * 100) / 100,
        latestListing: row.latestListing
      })),
      filters: {
        provinces: provinces.filter(Boolean).sort(),
        categories: categories.filter(Boolean).sort()
      }
    });
  } catch (error) {
    console.error('Market price summary failed', error);
    res.status(500).json({ message: 'Unable to load OFM price summaries right now.' });
  }
});

module.exports = router;
