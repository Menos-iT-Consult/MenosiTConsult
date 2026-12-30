import { NextResponse } from 'next/server';

const bcrypt = require('bcryptjs');
const crypto = require('node:crypto');
const db = require('../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const token = String(body.token || '');
    const password = String(body.password || '');
    if (!/^[a-f0-9]{64}$/i.test(token) || password.length < 8 || password.length > 200) {
      return NextResponse.json({ error: 'Enter a valid reset link and a password of 8 to 200 characters.' }, { status: 400 });
    }
    const account = await db.resetPortalPassword({
      accountType: 'staff',
      tokenHash: crypto.createHash('sha256').update(token).digest('hex'),
      passwordHash: await bcrypt.hash(password, 12),
    });
    if (!account) return NextResponse.json({ error: 'This reset link is invalid or has expired.' }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff reset-password error:', error);
    return NextResponse.json({ error: 'Could not reset the password.' }, { status: 500 });
  }
}
