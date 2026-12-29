import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { requireInternSession } = require('../../../../lib/intern-portal-auth');
const { newId } = require('../../../../lib/manage-helpers');

export async function GET(request) {
  try {
    const session = await requireInternSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    return NextResponse.json(await db.listInternCheckins(session.intern.id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not load check-ins.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await requireInternSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const body = await request.json().catch(() => ({}));
    const note = String(body.note || '').trim();
    const attendanceStatus = String(body.attendanceStatus || 'present');
    if (!note || note.length > 2000) return NextResponse.json({ error: 'Enter a check-in note of 1 to 2,000 characters.' }, { status: 400 });
    if (!['present', 'remote', 'late', 'absent'].includes(attendanceStatus)) {
      return NextResponse.json({ error: 'Choose a valid attendance status.' }, { status: 400 });
    }
    const checkin = await db.createInternCheckin({
      id: newId('intern-checkin'),
      internId: session.intern.id,
      supervisorId: '',
      note,
      attendanceStatus,
    });
    return NextResponse.json(checkin, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not record the check-in.' }, { status: 500 });
  }
}
