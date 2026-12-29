import { NextResponse } from 'next/server';

const auth = require('../../../../../lib/intern-portal-auth');

export async function POST() {
  return auth.clearInternSessionCookie(NextResponse.json({ success: true }));
}
