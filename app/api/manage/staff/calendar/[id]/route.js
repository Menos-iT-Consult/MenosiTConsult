import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');

export async function DELETE(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    if (!await db.deleteStaffCalendarEvent(id)) return NextResponse.json({ error: 'Calendar event not found.' }, { status: 404 });
    await db.recordStaffAuditLog({
      actorType: 'admin',
      actorName: 'Administrator',
      action: 'calendar_event.deleted',
      entityType: 'calendar_event',
      entityId: id,
      summary: 'Deleted a staff calendar event.',
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff calendar event delete error:', error);
    return NextResponse.json({ error: 'Could not delete the calendar event.' }, { status: 500 });
  }
}
