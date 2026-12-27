const mongoose = require('mongoose');

const SecurityEventSchema = new mongoose.Schema({
  type: { type: String, required: true, maxlength: 80 },
  fingerprint: { type: String, required: true, maxlength: 180 },
  occurredAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 30 },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { versionKey: false });

SecurityEventSchema.index({ fingerprint: 1, type: 1, occurredAt: -1 });
module.exports = mongoose.model('SecurityEvent', SecurityEventSchema);
