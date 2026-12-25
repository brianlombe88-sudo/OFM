const mongoose = require('mongoose');
const { SUPPORTED_CURRENCIES, LEGACY_CURRENCY } = require('../constants/currencies');

const OrderEventSchema = new mongoose.Schema({
  status: { type: String, required: true },
  note: { type: String, trim: true, maxlength: 500 },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  at: { type: Date, default: Date.now }
}, { _id: false });

const OrderSchema = new mongoose.Schema({
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  productSnapshot: {
    title: { type: String, trim: true },
    unit: String,
    image: String
  },
  quantity: { type: Number, required: true, min: 0.01 },
  productPrice: { type: Number, required: true, min: 0 },
  currency: { type: String, enum: SUPPORTED_CURRENCIES, default: LEGACY_CURRENCY },
  subtotal: { type: Number, required: true, min: 0 },
  platformFee: { type: Number, required: true, min: 0 },
  deliveryFee: { type: Number, default: 0, min: 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  status: {
    type: String,
    enum: ['pending', 'paid', 'processing', 'ready', 'shipped', 'delivered', 'cancelled'],
    default: 'pending',
    index: true
  },
  paymentStatus: { type: String, enum: ['unpaid', 'pending', 'paid', 'failed', 'refunded'], default: 'unpaid' },
  paymentMethod: { type: String, enum: ['cash_on_delivery', 'cash_on_pickup', 'mobile_money', 'bank_transfer'], default: 'cash_on_pickup' },
  paymentReference: { type: String, trim: true, maxlength: 120 },
  deliveryMethod: { type: String, enum: ['pickup', 'delivery'], default: 'pickup' },
  deliveryAddress: { type: String, trim: true, maxlength: 500 },
  deliveryRequest: { type: mongoose.Schema.Types.ObjectId, ref: 'DeliveryRequest' },
  receiptNumber: { type: String, unique: true, sparse: true },
  events: { type: [OrderEventSchema], default: [] },
  deliveredAt: Date
}, { timestamps: true });

OrderSchema.index({ buyer: 1, createdAt: -1 });
OrderSchema.index({ seller: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Order', OrderSchema);
