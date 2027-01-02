const mongoose = require('mongoose');

const AccountApplicationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  requestedRole: { type: String, enum: ['agent', 'farmer', 'transporter'], required: true },
  invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  emailVerifiedAt: { type: Date, required: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  reviewNote: { type: String, default: '', maxlength: 1000 },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  reviewedAt: { type: Date, default: null }
}, { timestamps: true });

AccountApplicationSchema.index({ status: 1, requestedRole: 1, createdAt: -1 });
module.exports = mongoose.model('AccountApplication', AccountApplicationSchema);
