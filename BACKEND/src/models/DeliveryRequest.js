const mongoose = require('mongoose');

const DeliveryEventSchema = new mongoose.Schema({
  status: { type: String, required: true },
  note: { type: String, maxlength: 500, default: '' },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  at: { type: Date, default: Date.now }
}, { _id: false });

const DeliveryRequestSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
  pickup: {
    location: String, address: String, province: String, district: String, town: String,
    latitude: Number, longitude: Number
  },
  dropoff: {
    location: String, address: String, province: String, district: String, town: String,
    latitude: Number, longitude: Number
  },
  transporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  status: {
    type: String,
    enum: ['requested', 'accepted', 'pickedup', 'intransit', 'delivered', 'cancelled'],
    default: 'requested'
  },
  estimatedFee: Number,
  actualFee: Number,
  proofOfDelivery: {
    receivedBy: { type: String, trim: true, maxlength: 120 },
    note: { type: String, trim: true, maxlength: 500 },
    confirmedAt: Date
  },
  events: { type: [DeliveryEventSchema], default: [] }
}, { timestamps: true });

DeliveryRequestSchema.index({ status: 1, createdAt: -1 });
DeliveryRequestSchema.index({ transporter: 1, status: 1 });

module.exports = mongoose.model('DeliveryRequest', DeliveryRequestSchema);
