const mongoose = require('mongoose');

const DeliveryEventSchema = new mongoose.Schema({
  status: { type: String, required: true },
  note: { type: String, trim: true, maxlength: 500 },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  at: { type: Date, default: Date.now }
}, { _id: false });

const LocationSchema = new mongoose.Schema({
  location: { type: String, trim: true, maxlength: 300 },
  address: { type: String, trim: true, maxlength: 500 },
  province: { type: String, trim: true, maxlength: 100 },
  district: { type: String, trim: true, maxlength: 100 },
  town: { type: String, trim: true, maxlength: 100 },
  latitude: Number,
  longitude: Number
}, { _id: false });

const DeliveryRequestSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  pickup: { type: LocationSchema, default: () => ({}) },
  dropoff: { type: LocationSchema, default: () => ({}) },
  transporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  status: {
    type: String,
    enum: ['requested', 'accepted', 'pickedup', 'intransit', 'delivered', 'cancelled'],
    default: 'requested',
    index: true
  },
  estimatedFee: { type: Number, min: 0 },
  actualFee: { type: Number, min: 0 },
  proofOfDelivery: {
    receivedBy: { type: String, trim: true, maxlength: 120 },
    note: { type: String, trim: true, maxlength: 500 },
    confirmedAt: Date
  },
  events: { type: [DeliveryEventSchema], default: [] }
}, { timestamps: true });

DeliveryRequestSchema.index({ status: 1, createdAt: -1 });
DeliveryRequestSchema.index({ transporter: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('DeliveryRequest', DeliveryRequestSchema);
