const test = require('node:test');
const assert = require('node:assert/strict');
const {
  getRequiredBootstrapPassword,
  isLegacyAdminPassword,
  verifyDatabaseAdmin,
} = require('../lib/admin-bootstrap');

test('bootstrap passwords must be configured and at least 12 characters', () => {
  assert.throws(() => getRequiredBootstrapPassword('ADMIN_PASSWORD', {}), /ADMIN_PASSWORD/);
  assert.throws(
    () => getRequiredBootstrapPassword('ACADEMY_ADMIN_PASSWORD', { ACADEMY_ADMIN_PASSWORD: 'short' }),
    /at least 12 characters/
  );
  assert.equal(
    getRequiredBootstrapPassword('ADMIN_PASSWORD', { ADMIN_PASSWORD: 'a-strong-password' }),
    'a-strong-password'
  );
});

test('known legacy default passwords are rejected for administrator accounts', () => {
  assert.equal(isLegacyAdminPassword('site', 'admin', 'admin123'), true);
  assert.equal(isLegacyAdminPassword('academy', 'admin', 'academy123'), true);
  assert.equal(isLegacyAdminPassword('academy', 'instructor', 'academy123'), false);
  assert.equal(isLegacyAdminPassword('site', 'admin', 'a-strong-password'), false);
});

test('site-admin authentication fails closed without database credentials', async () => {
  const compare = async () => true;
  assert.equal(await verifyDatabaseAdmin('admin', 'password', async () => null, compare), false);
  assert.equal(
    await verifyDatabaseAdmin('admin', 'password', async () => ({ username: 'admin', passwordHash: '' }), compare),
    false
  );
  assert.equal(
    await verifyDatabaseAdmin(
      'admin',
      'admin123',
      async () => ({ username: 'admin', passwordHash: 'stored-hash' }),
      compare
    ),
    false
  );
  await assert.rejects(
    verifyDatabaseAdmin('admin', 'password', async () => { throw new Error('database unavailable'); }, compare),
    /database unavailable/
  );
  assert.equal(
    await verifyDatabaseAdmin(
      'admin',
      'password',
      async () => ({ username: 'admin', passwordHash: 'stored-hash' }),
      compare
    ),
    true
  );
});
