const mongoose = require('mongoose');
const { SUPPORTED_CURRENCIES, DEFAULT_CURRENCY } = require('../constants/currencies');

const StorageEventSchema = new mongoose.Schema({
  status: { type: String, required: true },
  note: { type: String, trim: true, maxlength: 500 },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  at: { type: Date, default: Date.now }
}, { _id: false });

const StoragePaymentSchema = new mongoose.Schema({
  amount: { type: Number, required: true, min: 0.01 },
  currency: { type: String, enum: SUPPORTED_CURRENCIES, default: DEFAULT_CURRENCY },
  method: { type: String, enum: ['cash', 'mobile_money', 'bank_transfer'], required: true },
  reference: { type: String, trim: true, maxlength: 120 },
  note: { type: String, trim: true, maxlength: 300 },
  receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  receivedAt: { type: Date, default: Date.now }
}, { _id: true });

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
    enum: ['requested', 'approved', 'received', 'stored', 'dispatched', 'collected', 'rejected', 'cancelled'],
    default: 'requested',
    index: true
  },
  collectionReference: { type: String, trim: true, maxlength: 40, unique: true, sparse: true },
  buyerNote: { type: String, trim: true, maxlength: 500 },
  storageFee: {
    amount: { type: Number, min: 0 },
    currency: { type: String, enum: SUPPORTED_CURRENCIES, default: DEFAULT_CURRENCY },
    description: { type: String, trim: true, maxlength: 160 },
    storageDays: { type: Number, min: 0 },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    recordedAt: Date
  },
  storagePayments: { type: [StoragePaymentSchema], default: [] },
  storagePaymentStatus: { type: String, enum: ['not_set', 'unpaid', 'partial', 'paid'], default: 'not_set' },
  events: { type: [StorageEventSchema], default: [] },
  capacityReserved: { type: Boolean, default: false }
}, { timestamps: true });

StorageRequestSchema.index({ buyer: 1, createdAt: -1 });
StorageRequestSchema.index({ facility: 1, status: 1, createdAt: -1 });
module.exports = mongoose.model('StorageRequest', StorageRequestSchema);
