const crypto = require('node:crypto');

const TOKEN_BYTES = 32;

function createCertificateVerificationToken() {
  const token = crypto.randomBytes(TOKEN_BYTES).toString('base64url');
  return {
    token,
    tokenHash: crypto.createHash('sha256').update(token).digest('hex'),
  };
}

function hashCertificateVerificationToken(token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const bytes = Buffer.from(token, 'base64url');
  if (bytes.length !== TOKEN_BYTES || bytes.toString('base64url') !== token) return null;
  return crypto.createHash('sha256').update(token).digest('hex');
}

module.exports = {
  createCertificateVerificationToken,
  hashCertificateVerificationToken,
};
