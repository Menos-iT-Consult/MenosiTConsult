import { NextResponse } from 'next/server';
import { getAcademyDatabaseConfigError } from './lib/academy-db-config';
const { verifySignedCookie } = require('./lib/signed-cookie-verification');
const { isAcademyHostname, shouldRewriteAcademyRoot } = require('./lib/academy-site-url');
const { isStaffHostname } = require('./lib/staff-site-url');
const { isInternHostname } = require('./lib/intern-site-url');
const { isRecruiterHostname } = require('./lib/recruiter-site-url');
const { isAdminHostname } = require('./lib/admin-site-url');

/**
 * Auth gate for /admin.
 *
 * The Express backend sets a signed httpOnly cookie `admin_auth` via
 * cookie-parser + cookie-signature with secret SESSION_SECRET:
 *   raw value   = `s:<val>.<base64url-standard HMAC-SHA256 of <val>>`
 *   (cookie-signature strips trailing '=' padding from the base64 digest)
 *   cookie sent = encodeURIComponent(raw value)  → 's%3Atrue.XXXX'
 * Academy cookies use cookie-signature directly and omit the `s:` prefix.
 *
 * We verify both formats with edge-safe Web Crypto. Invalid signatures or a
 * missing cookie redirect to the relevant login page.
 *
 * NOTE: Next.js only loads middleware from the project root (or src/) —
 * `app/middleware.ts` is NOT picked up, hence this file's location.
 */

const COOKIE_NAME = 'admin_auth';
const STAFF_COOKIE_NAME = 'staff_portal_session';
const INTERN_COOKIE_NAME = 'intern_portal_session';
const RECRUITER_COOKIE_NAME = 'recruiter_portal_session';
const ACADEMY_API_HANDLER_PREFIXES = [
  '/api/academy/admin/',
  '/api/academy/auth/',
  '/api/academy/instructor/',
  '/api/academy/staff/',
  '/api/academy/student/',
  '/api/academy/certificates/verify/',
];
const ACADEMY_API_HANDLER_PATHS = new Set([
  '/api/academy/assignments',
  '/api/academy/contact',
  '/api/academy/enrollments',
  '/api/academy/grades',
  '/api/academy/payments/moolre/callback',
  '/api/academy/payments/rushpay/callback',
  '/api/academy/programs',
  '/api/academy/register',
  '/api/academy/invoices',
  '/api/academy/timetable',
  '/api/academy/site-settings',
  '/api/academy/submissions',
  '/api/academy/timetable',
]);

export async function middleware(request) {
  const { pathname } = request.nextUrl;
  const secret = process.env.SESSION_SECRET || '';
  const requestHostname = request.headers.get('host') || request.nextUrl.hostname;
  const academyHostname = isAcademyHostname(requestHostname);
  const staffHostname = isStaffHostname(requestHostname);
  const internHostname = isInternHostname(requestHostname);
  const recruiterHostname = isRecruiterHostname(requestHostname);
  const adminHostname = isAdminHostname(requestHostname);

  if (adminHostname && pathname === '/') {
    const hasAdminSession = await signedCookieValid(request, COOKIE_NAME, secret);
    return rewrite(request, hasAdminSession ? '/admin' : '/admin/login');
  }

  if (adminHostname && pathname === '/login') {
    return rewrite(request, '/admin/login');
  }

  if (adminHostname && pathname === '/admin/login') {
    return NextResponse.next();
  }

  if (adminHostname && pathname === '/admin') {
    const hasAdminSession = await signedCookieValid(request, COOKIE_NAME, secret);
    if (hasAdminSession) return NextResponse.next();
    return redirect(request, '/admin/login');
  }

  if (adminHostname && pathname.startsWith('/admin/')) {
    const hasAdminSession = await signedCookieValid(request, COOKIE_NAME, secret);
    if (pathname === '/admin/login') return NextResponse.next();
    if (hasAdminSession) return NextResponse.next();
    return redirect(request, '/admin/login');
  }

  if (adminHostname && pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  if (adminHostname) {
    return new NextResponse(null, { status: 404 });
  }

  if (recruiterHostname && pathname === '/') {
    const hasRecruiterSession = await signedCookieValid(request, RECRUITER_COOKIE_NAME, secret);
    return rewrite(request, hasRecruiterSession ? '/recruiter/portal' : '/recruiter/login');
  }

  if (pathname === '/recruiter' || pathname.startsWith('/recruiter/')) {
    if (!recruiterHostname) return new NextResponse(null, { status: 404 });
    const hasRecruiterSession = await signedCookieValid(request, RECRUITER_COOKIE_NAME, secret);
    if (pathname === '/recruiter/login' || pathname === '/recruiter/setup') return NextResponse.next();
    if (pathname === '/recruiter/forgot-password' || pathname === '/recruiter/reset-password') return NextResponse.next();
    if (hasRecruiterSession) return NextResponse.next();
    return redirect(request, '/recruiter/login');
  }

  if (pathname === '/api/recruiter' || pathname.startsWith('/api/recruiter/')) {
    if (!recruiterHostname) return NextResponse.json({ error: 'Not found.' }, { status: 401 });
    return NextResponse.next();
  }

  if (internHostname && pathname === '/') {
    const hasInternSession = await signedCookieValid(request, INTERN_COOKIE_NAME, secret);
    return rewrite(request, hasInternSession ? '/intern/portal' : '/intern/login');
  }

  if (pathname === '/intern' || pathname.startsWith('/intern/')) {
    if (!internHostname) return new NextResponse(null, { status: 404 });
    const hasInternSession = await signedCookieValid(request, INTERN_COOKIE_NAME, secret);
    if (pathname === '/intern/login' || pathname === '/intern/setup') return NextResponse.next();
    if (pathname === '/intern/forgot-password' || pathname === '/intern/reset-password') return NextResponse.next();
    if (hasInternSession) return NextResponse.next();
    return redirect(request, '/intern/login');
  }

  if (pathname === '/api/intern' || pathname.startsWith('/api/intern/')) {
    if (!internHostname) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
    return NextResponse.next();
  }

  if (staffHostname && pathname === '/') {
    const hasStaffSession = await signedCookieValid(request, STAFF_COOKIE_NAME, secret);
    return rewrite(request, hasStaffSession ? '/staff/portal' : '/staff/login');
  }

  if (pathname === '/staff' || pathname.startsWith('/staff/')) {
    if (!staffHostname) return new NextResponse(null, { status: 404 });
    const hasStaffSession = await signedCookieValid(request, STAFF_COOKIE_NAME, secret);
    if (pathname === '/staff/login') return NextResponse.next();
    if (pathname === '/staff/setup') return NextResponse.next();
    if (pathname === '/staff/forgot-password' || pathname === '/staff/reset-password') return NextResponse.next();
    if (hasStaffSession) return NextResponse.next();
    return redirect(request, '/staff/login');
  }

  if (pathname === '/api/staff' || pathname.startsWith('/api/staff/')) {
    if (!staffHostname) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
    return NextResponse.next();
  }

  if (pathname === '/') {
    if (shouldRewriteAcademyRoot(requestHostname, pathname)) {
      const url = request.nextUrl.clone();
      url.pathname = '/academy';
      return NextResponse.rewrite(url);
    }
    return NextResponse.next();
  }

  if (pathname === '/student') {
    if (await signedCookieValid(request, 'academy_student', secret)) {
      return redirect(request, '/academy/dashboard');
    }
    return rewrite(request, '/academy/login');
  }
  if (pathname === '/academy/login' && academyHostname) {
    return redirect(request, '/student');
  }

  if (pathname === '/admin' && academyHostname) {
    return rewrite(request, '/academy/admin/login');
  }
  if (pathname === '/academy/admin/login' && academyHostname) {
    return redirect(request, '/admin');
  }

  if (pathname === '/instructor') {
    return rewrite(request, '/instructor/login');
  }
  if (pathname === '/instructor/login') {
    return redirect(request, '/instructor');
  }
  if (pathname === '/contact') {
    if (academyHostname) return rewrite(request, '/academy/contact');
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/academy/')) {
    const academyDbConfigError = getAcademyDatabaseConfigError();
    if (academyDbConfigError) {
      return NextResponse.json({ error: academyDbConfigError }, { status: 503 });
    }
    // Let Academy handlers return their own JSON auth responses instead of
    // redirecting API calls to the site-admin login page.
    if (
      ACADEMY_API_HANDLER_PATHS.has(pathname) ||
      ACADEMY_API_HANDLER_PREFIXES.some((prefix) => pathname.startsWith(prefix))
    ) {
      return NextResponse.next();
    }
  }

  // ── Academy Admin (MITA staff) ────────────────────────────────────────────
  // Gated with its own signed cookie (academy_staff). Public route: the login
  // page itself.
  if (pathname === '/academy/admin/login') {
    return NextResponse.next();
  }
  if (pathname === '/academy/admin' || pathname.startsWith('/academy/admin/')) {
    const valid = await signedCookieValid(request, 'academy_staff', secret);
    if (valid) return NextResponse.next();
    return redirect(request, academyHostname ? '/admin' : '/academy/admin/login');
  }

  // ── Academy student portal ────────────────────────────────────────────────
  // Gated with its own signed cookie (academy_student). Public routes: the
  // landing page and the login/register pages.
  if (
    pathname === '/instructor/login' ||
    pathname === '/instructor/setup'
  ) {
    return NextResponse.next();
  }
  if (pathname === '/instructor' || pathname.startsWith('/instructor/')) {
    const valid = await signedCookieValid(request, 'academy_staff', secret);
    if (valid) return NextResponse.next();
    return redirect(request, '/instructor');
  }

  if (
    pathname === '/academy/login' ||
    pathname === '/academy/register' ||
    pathname === '/academy/terms' ||
    pathname === '/academy/privacy' ||
    pathname === '/academy/contact' ||
    pathname === '/academy/verify' ||
    pathname.startsWith('/academy/verify/') ||
    pathname === '/academy/certificate/verify' ||
    pathname.startsWith('/academy/certificate/verify/') ||
    pathname === '/academy/subjects' ||
    pathname.startsWith('/academy/subjects/') ||
    pathname === '/academy'
  ) {
    return NextResponse.next();
  }
  if (pathname === '/academy' || pathname.startsWith('/academy/')) {
    const valid = await signedCookieValid(request, 'academy_student', secret);
    if (valid) return NextResponse.next();
    return redirect(request, academyHostname ? '/student' : '/academy/login');
  }

  // ── Site admin (existing gate, unchanged) ─────────────────────────────────
  if (pathname === '/admin/login') {
    return NextResponse.next();
  }

  const valid = await signedCookieValid(request, COOKIE_NAME, secret);

  if (valid) {
    return NextResponse.next();
  }

  return redirect(request, '/admin/login');
}

async function signedCookieValid(request, name, secret) {
  const raw = request.cookies.get(name)?.value || '';
  if (!raw) return false;
  return verifySignedCookie(raw, secret);
}

function redirect(request, path) {
  const url = request.nextUrl.clone();
  url.pathname = path;
  url.search = '';
  return NextResponse.redirect(url);
}

function rewrite(request, path) {
  const url = request.nextUrl.clone();
  url.pathname = path;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: [
    '/',
    '/admin',
    '/admin/:path*',
    '/academy/:path*',
    '/api/academy/:path*',
    '/api/staff',
    '/api/staff/:path*',
    '/api/intern',
    '/api/intern/:path*',
    '/api/recruiter',
    '/api/recruiter/:path*',
    '/contact',
    '/instructor',
    '/instructor/:path*',
    '/intern',
    '/intern/:path*',
    '/recruiter',
    '/recruiter/:path*',
    '/staff/:path*',
    '/staff',
    '/student',
  ],
};
