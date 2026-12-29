const { sign, unsign } = require('cookie-signature');

const INTERN_SESSION_COOKIE = 'intern_portal_session';
const INTERN_SESSION_MAX_AGE = 12 * 60 * 60;

function setInternSessionCookie(response, internId) {
  response.cookies.set({
    name: INTERN_SESSION_COOKIE,
    value: sign(String(internId), process.env.SESSION_SECRET),
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: INTERN_SESSION_MAX_AGE,
  });
  return response;
}

function clearInternSessionCookie(response) {
  response.cookies.set({ name: INTERN_SESSION_COOKIE, value: '', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 0 });
  return response;
}

function readInternSessionId(request) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return null;
  const value = unsign(request.cookies.get(INTERN_SESSION_COOKIE)?.value || '', secret);
  return value === false ? null : value;
}

async function requireInternSession(request, db) {
  const id = readInternSessionId(request);
  if (!id) return { error: 'Sign in to access the intern portal.', status: 401 };
  const intern = await db.getInternAccount(id);
  if (!intern || intern.status !== 'active') return { error: 'This intern account is unavailable.', status: 401 };
  return { intern };
}

module.exports = { INTERN_SESSION_COOKIE, setInternSessionCookie, clearInternSessionCookie, readInternSessionId, requireInternSession };
