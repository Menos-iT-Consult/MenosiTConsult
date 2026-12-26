import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { requireAuth } = require('../../../../../lib/require-auth');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const params = new URL(request.url).searchParams;
    const limit = Number(params.get('limit') || 100);
    const search = String(params.get('search') || '').trim();
    if (!Number.isInteger(limit) || limit < 1 || limit > 500 || search.length > 120) {
      return NextResponse.json({ error: 'Use a limit from 1 to 500 and a search of 120 characters or fewer.' }, { status: 400 });
    }
    return NextResponse.json(await db.listStaffAuditLogs(limit, search), {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff audit log load error:', error);
    return NextResponse.json({ error: 'Could not load the staff activity log.' }, { status: 500 });
  }
}
