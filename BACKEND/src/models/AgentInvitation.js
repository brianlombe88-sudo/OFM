const mongoose = require('mongoose');

const AgentInvitationSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true, index: true },
  invitedEmail: { type: String, lowercase: true, trim: true, default: null },
  invitedRole: { type: String, enum: ['agent', 'farmer', 'transporter'], required: true },
  invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  consumedAt: { type: Date, default: null },
  expiresAt: { type: Date, required: true, index: true }
}, { timestamps: true });

AgentInvitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = mongoose.model('AgentInvitation', AgentInvitationSchema);
