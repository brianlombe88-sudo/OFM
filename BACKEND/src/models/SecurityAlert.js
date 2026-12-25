const mongoose = require('mongoose');

const SecurityAlertSchema = new mongoose.Schema({
  type: { type: String, required: true, trim: true, maxlength: 80 },
  severity: { type: String, enum: ['critical', 'high', 'medium', 'low'], default: 'medium' },
  title: { type: String, required: true, maxlength: 180 },
  message: { type: String, required: true, maxlength: 1200 },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  status: { type: String, enum: ['open', 'acknowledged', 'resolved'], default: 'open' },
  occurrenceCount: { type: Number, default: 1, min: 1 },
  fingerprint: { type: String, required: true, maxlength: 180 },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  firstSeenAt: { type: Date, default: Date.now },
  lastSeenAt: { type: Date, default: Date.now },
  acknowledgedAt: Date,
  acknowledgedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  resolvedAt: Date,
  resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

SecurityAlertSchema.index({ fingerprint: 1, status: 1 });
SecurityAlertSchema.index({ status: 1, severity: 1, lastSeenAt: -1 });

module.exports = mongoose.model('SecurityAlert', SecurityAlertSchema);
