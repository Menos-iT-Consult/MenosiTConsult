import { NextResponse } from 'next/server';

const bcrypt = require('bcryptjs');
const db = require('../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { hashStaffInvitationToken } = require('../../../../../lib/staff-portal');

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const tokenHash = hashStaffInvitationToken(body.token);
  const password = String(body.password || '');
  if (!tokenHash || password.length < 8 || password.length > 200) {
    return NextResponse.json(
      { error: 'Use a valid invitation link and a password between 8 and 200 characters.' },
      { status: 400 }
    );
  }
  try {
    const account = await db.acceptStaffPortalInvitation(tokenHash, bcrypt.hashSync(password, 12));
    if (!account) {
      return NextResponse.json(
        { error: 'This invitation is invalid, expired, or already used. Ask your administrator to resend it.' },
        { status: 410 }
      );
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff portal invitation acceptance error:', error);
    return NextResponse.json({ error: 'Could not set up your staff account.' }, { status: 500 });
  }
}
