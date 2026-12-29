import { NextResponse } from 'next/server';

const auth = require('../../../../../lib/recruiter-portal-auth');

export async function POST() {
  return auth.clearRecruiterSessionCookie(NextResponse.json({ success: true }));
}
