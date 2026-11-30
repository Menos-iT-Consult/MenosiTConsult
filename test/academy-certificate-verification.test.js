const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createCertificateVerificationToken,
  hashCertificateVerificationToken,
} = require('../lib/academy-certificate-verification');

test('creates an opaque verification token and validates its lookup hash', () => {
  const first = createCertificateVerificationToken();
  const second = createCertificateVerificationToken();

  assert.match(first.token, /^[A-Za-z0-9_-]{43}$/);
  assert.match(first.tokenHash, /^[a-f0-9]{64}$/);
  assert.equal(hashCertificateVerificationToken(first.token), first.tokenHash);
  assert.notEqual(first.tokenHash, second.tokenHash);
});

test('rejects malformed or non-canonical verification tokens', () => {
  assert.equal(hashCertificateVerificationToken('not-a-token'), null);
  assert.equal(hashCertificateVerificationToken('!'.repeat(43)), null);
});
