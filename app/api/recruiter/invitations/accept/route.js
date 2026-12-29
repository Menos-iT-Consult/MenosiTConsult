import { NextResponse } from 'next/server';

const bcrypt = require('bcryptjs');
const db = require('../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { hashStaffInvitationToken } = require('../../../../../lib/staff-portal');

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const token = String(body.token || '');
    const password = String(body.password || '');
    if (!token || password.length < 8 || password.length > 200) {
      return NextResponse.json({ error: 'Enter a valid invitation token and password.' }, { status: 400 });
    }
    const account = await db.acceptRecruiterInvitation(hashStaffInvitationToken(token), await bcrypt.hash(password, 12));
    if (!account) return NextResponse.json({ error: 'This invitation is invalid or has expired.' }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Recruiter invitation accept error:', error);
    return NextResponse.json({ error: 'Could not activate the account.' }, { status: 500 });
  }
}
