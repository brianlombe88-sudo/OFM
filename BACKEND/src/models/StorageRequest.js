const mongoose = require('mongoose');

const StorageEventSchema = new mongoose.Schema({
  status: { type: String, required: true },
  note: { type: String, trim: true, maxlength: 500 },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  at: { type: Date, default: Date.now }
}, { _id: false });

const StorageRequestSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  facility: { type: mongoose.Schema.Types.ObjectId, ref: 'StorageFacility', required: true, index: true },
  productTitle: { type: String, required: true, trim: true, maxlength: 160 },
  quantity: { type: Number, required: true, min: 0.01 },
  unit: { type: String, required: true, trim: true, maxlength: 30 },
  status: {
    type: String,
    enum: ['requested', 'approved', 'received', 'stored', 'collected', 'rejected', 'cancelled'],
    default: 'requested',
    index: true
  },
  collectionReference: { type: String, trim: true, maxlength: 40, unique: true, sparse: true },
  buyerNote: { type: String, trim: true, maxlength: 500 },
  events: { type: [StorageEventSchema], default: [] },
  capacityReserved: { type: Boolean, default: false },
  paymentStatus: { type: String, enum: ['pending', 'confirmed'], default: 'pending', index: true },
  paymentReference: { type: String, trim: true, maxlength: 120, default: '' },
  paymentConfirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  paymentConfirmedAt: { type: Date, default: null }
}, { timestamps: true });

StorageRequestSchema.index({ buyer: 1, createdAt: -1 });
StorageRequestSchema.index({ facility: 1, status: 1, createdAt: -1 });
module.exports = mongoose.model('StorageRequest', StorageRequestSchema);
