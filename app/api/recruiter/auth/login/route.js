import { NextResponse } from 'next/server';

const bcrypt = require('bcryptjs');
const db = require('../../../../../backend/db');
const auth = require('../../../../../lib/recruiter-portal-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!email || !password) return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    const account = await db.getRecruiterAuthByEmail(email);
    if (!account || account.status !== 'active' || !account.passwordHash ||
        !(await bcrypt.compare(password, account.passwordHash))) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }
    const response = NextResponse.json({ success: true, recruiter: { id: account.id, name: account.name, email: account.email } });
    return auth.setRecruiterSessionCookie(response, account.id);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Recruiter login error:', error);
    return NextResponse.json({ error: 'Login failed. Please try again.' }, { status: 500 });
  }
}
