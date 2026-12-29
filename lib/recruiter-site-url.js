const DEFAULT_RECRUITER_SITE_URL = 'https://recruiter.menositconsult.com';
const RECRUITER_HOSTNAME = 'recruiter.menositconsult.com';

function getRecruiterSiteUrl(request) {
  const configuredUrl = process.env.RECRUITER_SITE_URL;
  if (configuredUrl) return new URL(configuredUrl).origin;
  if (process.env.NODE_ENV !== 'production' && request?.url) {
    const requestUrl = new URL(request.url);
    return `${requestUrl.protocol}//recruiter.localhost${requestUrl.port ? `:${requestUrl.port}` : ''}`;
  }
  return DEFAULT_RECRUITER_SITE_URL;
}

function isRecruiterHostname(hostname) {
  let value = String(hostname || '').toLowerCase();
  try {
    value = new URL(`http://${value}`).hostname;
  } catch {
    return false;
  }
  const configured = process.env.RECRUITER_SITE_URL;
  const expected = configured ? new URL(configured).hostname : RECRUITER_HOSTNAME;
  return value === RECRUITER_HOSTNAME ||
    value === expected.toLowerCase() ||
    (process.env.NODE_ENV !== 'production' && value === 'recruiter.localhost');
}

module.exports = { DEFAULT_RECRUITER_SITE_URL, RECRUITER_HOSTNAME, getRecruiterSiteUrl, isRecruiterHostname };
