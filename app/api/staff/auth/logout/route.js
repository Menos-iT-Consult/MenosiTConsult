import { NextResponse } from 'next/server';

const auth = require('../../../../../lib/staff-portal-auth');

export async function POST() {
  return auth.clearStaffSessionCookie(NextResponse.json({ success: true }));
}
