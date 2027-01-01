const mongoose = require('mongoose');

const AccountInvitationSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true, index: true },
  invitedEmail: { type: String, lowercase: true, trim: true, default: null },
  invitedRole: { type: String, enum: ['agent', 'farmer', 'transporter'], required: true },
  invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  consumedAt: { type: Date, default: null },
  consumedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  expiresAt: { type: Date, required: true }
}, { timestamps: true });

AccountInvitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = mongoose.model('AccountInvitation', AccountInvitationSchema);
