const mongoose = require('mongoose');

const AgentInvitationSchema = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdByRole: { type: String, enum: ['admin', 'agent'], required: true },
  status: { type: String, enum: ['pending', 'used', 'revoked'], default: 'pending', index: true },
  expiresAt: { type: Date, required: true, index: true },
  usedAt: Date,
  revokedAt: Date
}, { timestamps: true });

AgentInvitationSchema.index({ email: 1, status: 1, expiresAt: 1 });
module.exports = mongoose.model('AgentInvitation', AgentInvitationSchema);
