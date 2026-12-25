const mongoose = require('mongoose');
const { SUPPORTED_CURRENCIES, LEGACY_CURRENCY } = require('../constants/currencies');

const ProductSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: String,
  category: String,
  price: { type: Number, required: true },
  currency: { type: String, enum: SUPPORTED_CURRENCIES, default: LEGACY_CURRENCY },
  unit: { type: String, default: 'kg' }, // kg, bag, crate, piece, etc
  quantity: { type: Number, default: 0 },
  minQuantity: { type: Number, default: 1 },
  location: {
    province: String,
    district: String,
    town: String
  },
  images: [String],
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  isSoldOut: { type: Boolean, default: false },
  rating: { type: Number, default: 5, min: 0, max: 5 },
  reviewCount: { type: Number, default: 0 },
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  views: { type: Number, default: 0 },
  isPaused: { type: Boolean, default: false },
  adminModeration: {
    action: { type: String, enum: ['hide', 'restore'] },
    reason: { type: String, maxlength: 1000 },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    at: Date
  },
  isFeatured: { type: Boolean, default: false },
  isAdminHidden: { type: Boolean, default: false },
  featuredUntil: Date
}, { timestamps: true });

module.exports = mongoose.model('Product', ProductSchema);
