const LEGACY_ADMIN_PASSWORDS = {
  site: 'admin123',
  academy: 'academy123',
};

const bcrypt = require('bcryptjs');

async function verifyDatabaseAdmin(username, password, getAdmin, compare = bcrypt.compare) {
  const admin = await getAdmin();
  if (!admin || !admin.passwordHash || username !== admin.username) return false;
  if (isLegacyAdminPassword('site', 'admin', password)) return false;
  return compare(String(password), admin.passwordHash);
}

function getRequiredBootstrapPassword(envName, env = process.env) {
  const password = env[envName];
  if (typeof password !== 'string' || password.length < 12) {
    throw new Error(`${envName} must be configured with at least 12 characters before first boot.`);
  }
  return password;
}

function isLegacyAdminPassword(accountType, role, password) {
  if (accountType === 'site') return password === LEGACY_ADMIN_PASSWORDS.site;
  return accountType === 'academy' && role === 'admin' && password === LEGACY_ADMIN_PASSWORDS.academy;
}

module.exports = {
  getRequiredBootstrapPassword,
  isLegacyAdminPassword,
  verifyDatabaseAdmin,
};
