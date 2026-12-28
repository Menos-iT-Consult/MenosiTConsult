import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { requireStaffSession } = require('../../../../../../lib/staff-portal-auth');
const { isStaffTaskStatus } = require('../../../../../../lib/staff-portal');

export async function PATCH(request, { params }) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const body = await request.json().catch(() => null);
    if (!isStaffTaskStatus(body?.status)) return NextResponse.json({ error: 'Choose a valid task status.' }, { status: 400 });
    const { id } = await params;
    if (!await db.getStaffTeamTask(session.staff.id, id)) return NextResponse.json({ error: 'Task not found in your teams.' }, { status: 404 });
    const task = await db.updateTeamLeadStaffTaskStatus(session.staff.id, id, body.status);
    if (!task) return NextResponse.json({ error: 'Complete prerequisite tasks before changing this task status.' }, { status: 409 });
    await db.recordStaffAuditLog({
      actorType: 'staff', actorId: session.staff.id, actorName: session.staff.name,
      action: 'task.status_updated', entityType: 'task', entityId: id,
      summary: `${session.staff.name} updated a team task status.`,
      metadata: { status: task.status },
    });
    return NextResponse.json(task);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Team lead task update error:', error);
    return NextResponse.json({ error: 'Could not update the team task.' }, { status: 500 });
  }
}
