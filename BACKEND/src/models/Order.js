const mongoose = require('mongoose');
const { SUPPORTED_CURRENCIES, LEGACY_CURRENCY } = require('../constants/currencies');

const OrderEventSchema = new mongoose.Schema({
  status: { type: String, required: true },
  note: { type: String, maxlength: 500, default: '' },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  at: { type: Date, default: Date.now }
}, { _id: false });

const OrderSchema = new mongoose.Schema({
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  quantity: { type: Number, required: true },
  productPrice: { type: Number, required: true },
  currency: { type: String, enum: SUPPORTED_CURRENCIES, default: LEGACY_CURRENCY },
  subtotal: { type: Number, required: true },
  platformFee: { type: Number, required: true },
  deliveryFee: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true },
  status: {
    type: String,
    enum: ['pending', 'paid', 'processing', 'ready', 'shipped', 'delivered', 'cancelled'],
    default: 'pending'
  },
  paymentMethod: String,
  deliveryMethod: { type: String, enum: ['pickup', 'delivery'], default: 'pickup' },
  deliveryAddress: String,
  deliveryRequest: { type: mongoose.Schema.Types.ObjectId, ref: 'DeliveryRequest' },
  events: { type: [OrderEventSchema], default: [] },
  deliveredAt: Date
}, { timestamps: true });

module.exports = mongoose.model('Order', OrderSchema);
