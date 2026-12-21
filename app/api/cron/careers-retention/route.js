import { NextResponse } from 'next/server';
const crypto = require('node:crypto');
const db = require('../../../../backend/db');
const { noDbErrorResponse, requireDbResponse } = require('../../../../lib/api-helpers');

function isAuthorized(request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get('authorization') || '';
  if (!secret) return null;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authorization);
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

export async function GET(request) {
  const authorized = isAuthorized(request);
  if (authorized === null) {
    return NextResponse.json({ error: 'CRON_SECRET is not configured.' }, { status: 503 });
  }
  if (!authorized) return NextResponse.json({ error: 'Not authorized.' }, { status: 401 });
  if (!db.pool) return requireDbResponse();

  try {
    const deletedApplications = await db.purgeExpiredCareerApplications();
    return NextResponse.json(
      { deletedApplications },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Career application retention cleanup error:', error);
    return NextResponse.json({ error: 'Could not clean up expired career applications.' }, { status: 500 });
  }
}
