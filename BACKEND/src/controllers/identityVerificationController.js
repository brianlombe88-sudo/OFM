const IdentityDocument = require('../models/IdentityDocument');
const User = require('../models/User');
const { encryptDocument, decryptDocument } = require('../services/identityDocumentVault');

const ALLOWED_KINDS = ['identity_document', 'selfie', 'vehicle_document', 'driver_document'];
const MAX_FILE_BYTES = 1024 * 1024;

function decodeUpload(file) {
  if (!file || typeof file !== 'object' || !ALLOWED_KINDS.includes(file.kind) ||
      typeof file.name !== 'string' || typeof file.mimeType !== 'string' ||
      typeof file.data !== 'string' || !/^data:(image\/(?:jpeg|png)|application\/pdf);base64,/.test(file.data)) {
    throw new Error('Each document must be a JPEG, PNG or PDF file with a valid file name.');
  }
  const match = file.data.match(/^data:(image\/(?:jpeg|png)|application\/pdf);base64,(.+)$/);
  if (!match) throw new Error('The uploaded file format is not supported.');
  const mimeType = match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length || buffer.length > MAX_FILE_BYTES) throw new Error('Each file must be 1 MB or smaller.');
  const isJpeg = mimeType === 'image/jpeg' && buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng = mimeType === 'image/png' && buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const isPdf = file.kind !== 'selfie' && mimeType === 'application/pdf' && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  if (!isJpeg && !isPng && !isPdf) throw new Error('The file contents do not match the selected file type.');
  return {
    kind: file.kind,
    originalName: file.kind + (mimeType === 'application/pdf' ? '.pdf' : mimeType === 'image/png' ? '.png' : '.jpg'),
    mimeType,
    buffer
  };
}

async function submitIdentityVerification(req, res) {
  try {
    if (req.body?.consent !== true) return res.status(400).json({ message: 'Consent to secure identity document processing is required.' });
    if (!['farmer', 'marketeer', 'transporter'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Identity verification documents are only required for seller and transporter accounts.' });
    }
    const files = Array.isArray(req.body?.documents) ? req.body.documents : [];
    const decoded = files.map(decodeUpload);
    const required = req.user.role === 'transporter'
      ? ['identity_document', 'selfie', 'vehicle_document', 'driver_document']
      : ['identity_document', 'selfie'];
    const supplied = new Set(decoded.map(file => file.kind));
    if (decoded.length !== required.length || required.some(kind => !supplied.has(kind))) {
      return res.status(400).json({ message: 'Submit an identity document and selfie. Transporters must also submit vehicle and driving documents.' });
    }
    const encrypted = decoded.map(file => ({ ...file, ...encryptDocument(file.buffer) }));
    await Promise.all(encrypted.map(file => IdentityDocument.findOneAndUpdate(
      { user: req.user._id, kind: file.kind },
      { $set: { originalName: file.originalName, mimeType: file.mimeType, iv: file.iv, authTag: file.authTag, encryptedData: file.encryptedData, sha256: file.sha256, submittedAt: new Date(), retentionExpiresAt: null } },
      { upsert: true, new: true, runValidators: true }
    )));
    await User.updateOne(
      { _id: req.user._id },
      { $set: { verificationStatus: 'pending', verificationSubmittedAt: new Date(), verificationReviewedAt: null, verificationReviewedBy: null, verificationReviewNote: '', isIdVerified: false } }
    );
    return res.status(201).json({ message: 'Your documents were encrypted and submitted for private administrator review.', verificationStatus: 'pending' });
  } catch (error) {
    if (error.code === 'IDENTITY_STORAGE_NOT_CONFIGURED' || error.code === 'IDENTITY_STORAGE_MISCONFIGURED') {
      return res.status(503).json({ message: error.message });
    }
    if (error.message && !error.name?.includes('Mongo')) return res.status(400).json({ message: error.message });
    console.error('Identity submission failed', error.message);
    return res.status(500).json({ message: 'Unable to submit identity documents right now.' });
  }
}

async function listIdentitySubmissions(req, res) {
  try {
    const users = await User.find({
      role: { $in: ['farmer', 'marketeer', 'transporter'] },
      verificationStatus: { $in: ['pending', 'rejected', 'resubmission_required'] }
    }).select('name email role verificationStatus verificationSubmittedAt verificationReviewedAt verificationReviewNote').sort({ verificationSubmittedAt: 1 }).limit(100).lean();
    const docs = await IdentityDocument.aggregate([
      { $match: { user: { $in: users.map(user => user._id) } } },
      { $group: { _id: '$user', kinds: { $addToSet: '$kind' } } }
    ]);
    const byUser = new Map(docs.map(item => [String(item._id), item.kinds]));
    return res.json({ submissions: users.map(user => ({ ...user, documentKinds: byUser.get(String(user._id)) || [] })) });
  } catch (error) {
    console.error('Identity review list failed', error.message);
    return res.status(500).json({ message: 'Unable to load identity submissions.' });
  }
}

async function getIdentityDocument(req, res) {
  try {
    const { userId, kind } = req.params;
    if (!/^[a-f0-9]{24}$/i.test(userId)) return res.status(400).json({ message: 'Invalid account reference.' });
    if (!['identity_document', 'selfie', 'vehicle_document', 'driver_document'].includes(kind)) return res.status(400).json({ message: 'Invalid document type.' });
    const record = await IdentityDocument.findOne({ user: userId, kind }).select('+iv +authTag +encryptedData +sha256');
    if (!record) return res.status(404).json({ message: 'Document not found.' });
    const data = decryptDocument(record);
    const AdminAuditLog = require('../models/AdminAuditLog');
    await AdminAuditLog.create({
      actor: req.user._id,
      action: 'identity_document_viewed',
      targetType: 'identity_document',
      targetId: record._id,
      reason: 'Authorised administrator reviewed a private identity document.',
      metadata: { userId: String(userId), kind }
    });
    res.set('Cache-Control', 'no-store, private');
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Content-Disposition', 'inline; filename="' + record.originalName.replace(/["\\\\]/g, '') + '"');
    return res.type(record.mimeType).send(data);
  } catch (error) {
    console.error('Identity document retrieval failed', error.message);
    return res.status(500).json({ message: 'Unable to open this private document.' });
  }
}

async function reviewIdentitySubmission(req, res) {
  try {
    const { userId, decision, note } = req.body || {};
    if (typeof userId !== 'string' || !/^[a-f0-9]{24}$/i.test(userId)) return res.status(400).json({ message: 'Invalid account reference.' });
    const cleanNote = typeof note === 'string' ? note.trim().slice(0, 1000) : '';
    if (!['approved', 'rejected', 'resubmission_required'].includes(decision) || cleanNote.length < 8) {
      return res.status(400).json({ message: 'Choose an outcome and provide a review note of at least 8 characters.' });
    }
    const user = await User.findById(userId);
    if (!user || !['farmer', 'marketeer', 'transporter'].includes(user.role)) return res.status(404).json({ message: 'Verification submission not found.' });
    const required = user.role === 'transporter'
      ? ['identity_document', 'selfie', 'vehicle_document', 'driver_document']
      : ['identity_document', 'selfie'];
    const documents = await IdentityDocument.find({ user: user._id }).select('kind');
    if (decision === 'approved' && required.some(kind => !documents.some(document => document.kind === kind))) {
      return res.status(409).json({ message: 'The required identity documents are incomplete. Approval is blocked.' });
    }
    user.verificationStatus = decision;
    user.verificationReviewedAt = new Date();
    user.verificationReviewedBy = req.user._id;
    user.verificationReviewNote = cleanNote;
    user.isIdVerified = decision === 'approved';
    await user.save();
    await IdentityDocument.updateMany({ user: user._id }, { $set: { retentionExpiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000) } });
    const AdminAuditLog = require('../models/AdminAuditLog');
    await AdminAuditLog.create({
      actor: req.user._id,
      action: 'identity_verification_' + decision,
      targetType: 'user',
      targetId: user._id,
      reason: cleanNote,
      metadata: { role: user.role }
    });
    return res.json({ message: 'Identity verification decision recorded.', verificationStatus: user.verificationStatus, isIdVerified: user.isIdVerified });
  } catch (error) {
    console.error('Identity review failed', error.message);
    return res.status(500).json({ message: 'Unable to save the verification decision.' });
  }
}

module.exports = { submitIdentityVerification, listIdentitySubmissions, getIdentityDocument, reviewIdentitySubmission };
