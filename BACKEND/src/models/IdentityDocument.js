const mongoose = require('mongoose');

const IdentityDocumentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  kind: { type: String, enum: ['identity_document', 'selfie', 'vehicle_document', 'driver_document'], required: true },
  originalName: { type: String, required: true, maxlength: 160 },
  mimeType: { type: String, enum: ['image/jpeg', 'image/png', 'application/pdf'], required: true },
  iv: { type: Buffer, required: true, select: false },
  authTag: { type: Buffer, required: true, select: false },
  encryptedData: { type: Buffer, required: true, select: false },
  sha256: { type: String, required: true, select: false },
  submittedAt: { type: Date, default: Date.now },
  retentionExpiresAt: { type: Date, default: null }
}, { timestamps: true });

IdentityDocumentSchema.index({ user: 1, kind: 1 }, { unique: true });
IdentityDocumentSchema.index({ retentionExpiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = mongoose.model('IdentityDocument', IdentityDocumentSchema);
