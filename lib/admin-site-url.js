const DEFAULT_ADMIN_SITE_URL = 'https://admin.menositconsult.com';
const ADMIN_HOSTNAME = 'admin.menositconsult.com';

function getAdminSiteUrl(request) {
  const configuredUrl = process.env.ADMIN_SITE_URL;
  if (configuredUrl) return new URL(configuredUrl).origin;
  if (process.env.NODE_ENV !== 'production' && request?.url) {
    const requestUrl = new URL(request.url);
    return `${requestUrl.protocol}//admin.localhost${requestUrl.port ? `:${requestUrl.port}` : ''}`;
  }
  return DEFAULT_ADMIN_SITE_URL;
}

function isAdminHostname(hostname) {
  let value = String(hostname || '').toLowerCase();
  try {
    value = new URL(`http://${value}`).hostname;
  } catch {
    return false;
  }
  const configured = process.env.ADMIN_SITE_URL;
  const expected = configured ? new URL(configured).hostname : ADMIN_HOSTNAME;
  return value === ADMIN_HOSTNAME ||
    value === expected.toLowerCase() ||
    (process.env.NODE_ENV !== 'production' && value === 'admin.localhost');
}

module.exports = {
  DEFAULT_ADMIN_SITE_URL,
  ADMIN_HOSTNAME,
  getAdminSiteUrl,
  isAdminHostname,
};
