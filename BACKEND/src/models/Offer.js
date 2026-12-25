const mongoose = require('mongoose');
const OfferEventSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, enum: ['created', 'countered', 'accepted', 'rejected', 'withdrawn'], required: true },
  price: { type: Number, min: 0 },
  note: { type: String, trim: true, maxlength: 500 },
  at: { type: Date, default: Date.now }
}, { _id: false });
const OfferSchema = new mongoose.Schema({
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  productTitle: { type: String, required: true, trim: true },
  currency: { type: String, required: true }, unit: { type: String, default: 'unit' },
  kind: { type: String, enum: ['offer', 'preorder'], required: true, default: 'offer' },
  quantity: { type: Number, required: true, min: 0.01 },
  askingPrice: { type: Number, required: true, min: 0 },
  offeredPrice: { type: Number, required: true, min: 0 },
  expectedDate: Date, message: { type: String, trim: true, maxlength: 500 },
  status: { type: String, enum: ['pending_seller', 'pending_buyer', 'accepted', 'rejected', 'withdrawn'], default: 'pending_seller', index: true },
  events: { type: [OfferEventSchema], default: [] }
}, { timestamps: true });
OfferSchema.index({ buyer: 1, createdAt: -1 });
OfferSchema.index({ seller: 1, status: 1, createdAt: -1 });
module.exports = mongoose.model('Offer', OfferSchema);
