const crypto = require('crypto');

function encryptionKey() {
  const raw = process.env.OFM_IDENTITY_ENCRYPTION_KEY;
  if (!raw) {
    const error = new Error('Private identity document storage is not configured yet.');
    error.code = 'IDENTITY_STORAGE_NOT_CONFIGURED';
    throw error;
  }
  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) {
    const error = new Error('Private identity document storage is not configured correctly.');
    error.code = 'IDENTITY_STORAGE_MISCONFIGURED';
    throw error;
  }
  return key;
}

function encryptDocument(buffer) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encryptedData = Buffer.concat([cipher.update(buffer), cipher.final()]);
  return {
    iv,
    authTag: cipher.getAuthTag(),
    encryptedData,
    sha256: crypto.createHash('sha256').update(buffer).digest('hex')
  };
}

function decryptDocument(record) {
  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), record.iv);
  decipher.setAuthTag(record.authTag);
  return Buffer.concat([decipher.update(record.encryptedData), decipher.final()]);
}

module.exports = { encryptDocument, decryptDocument };
