import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');

export async function PATCH(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    if (!await db.closeStaffPoll(id)) return NextResponse.json({ error: 'Open poll not found.' }, { status: 404 });
    await db.recordStaffAuditLog({
      actorType: 'admin', actorName: 'Administrator',
      action: 'poll.closed', entityType: 'poll', entityId: id,
      summary: 'Closed a staff poll.',
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff poll close error:', error);
    return NextResponse.json({ error: 'Could not close the poll.' }, { status: 500 });
  }
}
