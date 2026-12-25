const mongoose = require('mongoose');

const PromotionSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['featured', 'sponsored'], required: true },
  status: { type: String, enum: ['pending_payment', 'scheduled', 'active', 'expired', 'cancelled'], default: 'scheduled' },
  startsAt: { type: Date, required: true },
  endsAt: { type: Date, required: true },
  amount: { type: Number, min: 0, default: 0 },
  currency: { type: String, default: 'ZMW' },
  paymentStatus: { type: String, enum: ['not_required', 'pending', 'confirmed', 'failed'], default: 'not_required' },
  paymentReference: { type: String, default: null, maxlength: 180 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  auditReason: { type: String, default: '', maxlength: 1000 }
}, { timestamps: true });

PromotionSchema.index({ status: 1, startsAt: 1, endsAt: 1 });
PromotionSchema.index({ product: 1, status: 1 });

module.exports = mongoose.model('Promotion', PromotionSchema);
