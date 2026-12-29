import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { requireInternSession } = require('../../../../lib/intern-portal-auth');

export async function GET(request) {
  try {
    const session = await requireInternSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    return NextResponse.json(await db.listInternAnnouncements());
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Intern announcements load error:', error);
    return NextResponse.json({ error: 'Could not load announcements.' }, { status: 500 });
  }
}
