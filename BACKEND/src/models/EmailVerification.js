const mongoose = require('mongoose');

const EmailVerificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0, min: 0 },
  expiresAt: { type: Date, required: true, expires: 0 },
  consumedAt: { type: Date, default: null }
}, { timestamps: true });

EmailVerificationSchema.index({ user: 1, consumedAt: 1, createdAt: -1 });
module.exports = mongoose.model('EmailVerification', EmailVerificationSchema);
