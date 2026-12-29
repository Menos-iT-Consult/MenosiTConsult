const DEFAULT_INTERN_SITE_URL = 'https://intern.menositconsult.com';
const INTERN_HOSTNAME = 'intern.menositconsult.com';

function getInternSiteUrl(request) {
  const configuredUrl = process.env.INTERN_SITE_URL;
  if (configuredUrl) return new URL(configuredUrl).origin;
  if (process.env.NODE_ENV !== 'production' && request?.url) {
    const requestUrl = new URL(request.url);
    return `${requestUrl.protocol}//intern.localhost${requestUrl.port ? `:${requestUrl.port}` : ''}`;
  }
  return DEFAULT_INTERN_SITE_URL;
}

function isInternHostname(hostname) {
  let requestHostname = String(hostname || '').toLowerCase();
  try {
    requestHostname = new URL(`http://${requestHostname}`).hostname;
  } catch {
    return false;
  }
  const configuredUrl = process.env.INTERN_SITE_URL;
  const expectedHostname = configuredUrl ? new URL(configuredUrl).hostname : INTERN_HOSTNAME;
  return requestHostname === expectedHostname.toLowerCase() ||
    (process.env.NODE_ENV !== 'production' &&
      requestHostname === `intern.localhost`);
}

module.exports = { DEFAULT_INTERN_SITE_URL, INTERN_HOSTNAME, getInternSiteUrl, isInternHostname };
