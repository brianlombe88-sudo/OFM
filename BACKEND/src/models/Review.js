const mongoose = require('mongoose');

const ReviewSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  reviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  reviewee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: String,
  tags: [{ type: String, enum: ['Fresh produce', 'Fast delivery', 'Accurate weight', 'Good communication', 'Fair price'] }],
  type: { type: String, enum: ['product', 'seller', 'transporter'] }
}, { timestamps: true });

module.exports = mongoose.model('Review', ReviewSchema);
