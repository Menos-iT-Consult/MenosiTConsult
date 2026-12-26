const { sign, unsign } = require('cookie-signature');

const STAFF_SESSION_COOKIE = 'staff_portal_session';
const STAFF_SESSION_MAX_AGE = 12 * 60 * 60;

function setStaffSessionCookie(response, staffId) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error('SESSION_SECRET is required for staff sign-in.');
  response.cookies.set({
    name: STAFF_SESSION_COOKIE,
    value: sign(String(staffId), secret),
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: STAFF_SESSION_MAX_AGE,
  });
  return response;
}

function clearStaffSessionCookie(response) {
  response.cookies.set({
    name: STAFF_SESSION_COOKIE,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}

function readStaffSessionId(request) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return null;
  const cookie = request.cookies.get(STAFF_SESSION_COOKIE);
  if (!cookie) return null;
  const staffId = unsign(cookie.value, secret);
  return staffId === false ? null : staffId;
}

async function requireStaffSession(request, db) {
  const id = readStaffSessionId(request);
  if (!id) return { error: 'Sign in to access the staff portal.', status: 401 };
  const staff = await db.getStaffPortalAccount(id);
  if (!staff || staff.status !== 'active') {
    return { error: 'This staff account is unavailable.', status: 401 };
  }
  return { staff };
}

module.exports = {
  STAFF_SESSION_COOKIE,
  STAFF_SESSION_MAX_AGE,
  clearStaffSessionCookie,
  readStaffSessionId,
  requireStaffSession,
  setStaffSessionCookie,
};
