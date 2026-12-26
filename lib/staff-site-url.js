const DEFAULT_STAFF_SITE_URL = 'https://staff.menositconsult.com';
const STAFF_HOSTNAME = 'staff.menositconsult.com';

function getStaffSiteUrl(request) {
  const configuredUrl = process.env.STAFF_SITE_URL;
  if (configuredUrl) return new URL(configuredUrl).origin;
  if (process.env.NODE_ENV !== 'production' && request?.url) {
    const requestUrl = new URL(request.url);
    return `${requestUrl.protocol}//staff.localhost${requestUrl.port ? `:${requestUrl.port}` : ''}`;
  }
  return DEFAULT_STAFF_SITE_URL;
}

function isStaffHostname(hostname) {
  let requestHostname = String(hostname || '').toLowerCase();
  try {
    requestHostname = new URL(`http://${requestHostname}`).hostname;
  } catch {
    return false;
  }

  const configuredUrl = process.env.STAFF_SITE_URL;
  const expectedHostname = configuredUrl ? new URL(configuredUrl).hostname : STAFF_HOSTNAME;
  if (requestHostname === expectedHostname.toLowerCase()) return true;
  return process.env.NODE_ENV !== 'production' && requestHostname.endsWith('.localhost');
}

module.exports = {
  DEFAULT_STAFF_SITE_URL,
  STAFF_HOSTNAME,
  getStaffSiteUrl,
  isStaffHostname,
};
