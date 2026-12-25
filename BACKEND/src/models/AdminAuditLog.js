const mongoose = require('mongoose');

const AdminAuditLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true, trim: true, maxlength: 80 },
  targetType: { type: String, enum: ['user', 'product', 'promotion', 'security_alert', 'system'], required: true },
  targetId: { type: mongoose.Schema.Types.ObjectId, default: null },
  reason: { type: String, required: true, trim: true, maxlength: 1000 },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  createdAt: { type: Date, default: Date.now, immutable: true }
}, { versionKey: false });

AdminAuditLogSchema.index({ createdAt: -1 });
AdminAuditLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });

module.exports = mongoose.model('AdminAuditLog', AdminAuditLogSchema);
