const mongoose = require('mongoose');

const DisputeSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  reason: { type: String, enum: ['missing_items', 'damaged_goods', 'incorrect_quantity', 'not_received', 'other'], required: true },
  description: { type: String, trim: true, maxlength: 1500, default: '' },
  status: { type: String, enum: ['open', 'under_review', 'resolved', 'rejected'], default: 'open', index: true },
  resolution: { type: String, trim: true, maxlength: 1500, default: '' },
  resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  resolvedAt: Date
}, { timestamps: true });

module.exports = mongoose.model('Dispute', DisputeSchema);
