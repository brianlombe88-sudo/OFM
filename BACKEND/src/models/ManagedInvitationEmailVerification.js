const mongoose = require('mongoose');

const ManagedInvitationEmailVerificationSchema = new mongoose.Schema({
  invitation: { type: mongoose.Schema.Types.ObjectId, ref: 'AccountInvitation', required: true, index: true },
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0, min: 0 },
  expiresAt: { type: Date, required: true, expires: 0 },
  verifiedAt: { type: Date, default: null },
  usedAt: { type: Date, default: null }
}, { timestamps: true });

ManagedInvitationEmailVerificationSchema.index({ invitation: 1, email: 1, createdAt: -1 });
module.exports = mongoose.model('ManagedInvitationEmailVerification', ManagedInvitationEmailVerificationSchema);
