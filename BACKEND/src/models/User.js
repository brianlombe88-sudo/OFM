const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { SUPPORTED_CURRENCIES, DEFAULT_CURRENCY } = require('../constants/currencies');

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  phone: { type: String, required: true },
  password: { type: String, required: true },
  role: {
    type: String,
    enum: ['buyer', 'farmer', 'marketeer', 'transporter', 'agent', 'admin'],
    default: 'buyer'
  },
  defaultCurrency: { type: String, enum: SUPPORTED_CURRENCIES, default: DEFAULT_CURRENCY },
  location: {
    province: String,
    district: String,
    town: String,
    address: String
  },
  isActive: { type: Boolean, default: true },
  approvalStatus: { type: String, enum: ['not_required', 'pending', 'approved', 'rejected'], default: 'not_required', index: true },
  approvedAt: Date,
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  rejectedAt: Date,
  rejectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  registrationSource: { type: String, enum: ['public', 'admin', 'agent'], default: 'public' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  rating: { type: Number, default: 5, min: 0, max: 5 },
  completedTransactions: { type: Number, default: 0 },
  profilePhoto: String,
  bio: String,
  followers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  following: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  isIdVerified: { type: Boolean, default: false },
  isFarmVerified: { type: Boolean, default: false },
  isTopSeller: { type: Boolean, default: false },
  transporterAvailability: { type: Boolean, default: false },
  isFacilityAgent: { type: Boolean, default: false },
  adminDeactivatedAt: Date,
  adminDeactivatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  adminActionReason: { type: String, default: '', maxlength: 1000 },
  isAdminDeleted: { type: Boolean, default: false },
  adminDeletedAt: Date,
  coordinates: { latitude: Number, longitude: Number },
  lastSeenAt: { type: Date, default: null, index: true }
}, { timestamps: true });

UserSchema.pre('save', async function() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

UserSchema.methods.comparePassword = async function(password) {
  return await bcrypt.compare(password, this.password);
};

module.exports = mongoose.model('User', UserSchema);
