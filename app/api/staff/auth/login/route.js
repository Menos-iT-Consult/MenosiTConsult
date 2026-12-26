import { NextResponse } from 'next/server';

const bcrypt = require('bcryptjs');
const db = require('../../../../../backend/db');
const auth = require('../../../../../lib/staff-portal-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const {
  createLoginProtectionKeys,
  getClientIp,
  loginProtectionResponse,
} = require('../../../../../lib/academy-login-rate-limit');

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!email || !password) {
    return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
  }
  if (!process.env.SESSION_SECRET) {
    return NextResponse.json({ error: 'Sign-in is temporarily unavailable.' }, { status: 503 });
  }

  const protectionKeys = createLoginProtectionKeys({
    accountType: 'staff',
    account: email,
    clientIp: getClientIp(request),
    secret: process.env.SESSION_SECRET,
  });
  try {
    const protection = await db.reserveStaffPortalLoginAttempts(protectionKeys);
    if (!protection.allowed) {
      const blocked = loginProtectionResponse(protection.retryAfterSeconds);
      return NextResponse.json(
        { error: blocked.message },
        { status: 429, headers: { 'Retry-After': String(blocked.seconds) } }
      );
    }
    const account = await db.getStaffPortalAuthByEmail(email);
    if (
      !account ||
      account.status !== 'active' ||
      !account.passwordHash ||
      !(await bcrypt.compare(password, account.passwordHash))
    ) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }
    await db.clearStaffPortalLoginAttempts(protectionKeys);
    const response = NextResponse.json({
      success: true,
      staff: { id: account.id, name: account.name, email: account.email },
    });
    auth.setStaffSessionCookie(response, account.id);
    return response;
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff portal login error:', error);
    return NextResponse.json({ error: 'Login failed. Please try again.' }, { status: 500 });
  }
}
