const mongoose = require('mongoose');

const AnalyticsEventSchema = new mongoose.Schema({
  type: { type: String, enum: ['product_view', 'search'], required: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  keyword: { type: String, maxlength: 100 },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

AnalyticsEventSchema.index({ seller: 1, type: 1, createdAt: -1 });
AnalyticsEventSchema.index({ keyword: 1, type: 1, createdAt: -1 });

module.exports = mongoose.model('AnalyticsEvent', AnalyticsEventSchema);
