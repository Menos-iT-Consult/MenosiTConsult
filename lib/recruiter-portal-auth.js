const { sign, unsign } = require('cookie-signature');

const RECRUITER_SESSION_COOKIE = 'recruiter_portal_session';
const RECRUITER_SESSION_MAX_AGE = 12 * 60 * 60;

function setRecruiterSessionCookie(response, recruiterId) {
  response.cookies.set({
    name: RECRUITER_SESSION_COOKIE,
    value: sign(String(recruiterId), process.env.SESSION_SECRET),
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: RECRUITER_SESSION_MAX_AGE,
  });
  return response;
}

function clearRecruiterSessionCookie(response) {
  response.cookies.set({
    name: RECRUITER_SESSION_COOKIE,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}

function readRecruiterSessionId(request) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return null;
  const value = unsign(request.cookies.get(RECRUITER_SESSION_COOKIE)?.value || '', secret);
  return value === false ? null : value;
}

async function requireRecruiterSession(request, db) {
  const id = readRecruiterSessionId(request);
  if (!id) return { error: 'Sign in to access the recruiter portal.', status: 401 };
  const recruiter = await db.getRecruiterAccount(id);
  if (!recruiter || recruiter.status !== 'active') {
    return { error: 'This recruiter account is unavailable.', status: 401 };
  }
  return { recruiter };
}

module.exports = {
  RECRUITER_SESSION_COOKIE,
  setRecruiterSessionCookie,
  clearRecruiterSessionCookie,
  readRecruiterSessionId,
  requireRecruiterSession,
};
