import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { isStaffTaskStatus } = require('../../../../../../lib/staff-portal');
const { requireStaffSession } = require('../../../../../../lib/staff-portal-auth');

export async function PATCH(request, { params }) {
  try {
    const result = await requireStaffSession(request, db);
    if (result.error) return NextResponse.json({ error: result.error }, { status: result.status });
    const body = await request.json().catch(() => null);
    if (!isStaffTaskStatus(body?.status)) {
      return NextResponse.json({ error: 'Choose a valid task status.' }, { status: 400 });
    }
    const { id } = await params;
    if (!await db.canStaffAccessTask(result.staff.id, id)) {
      return NextResponse.json({ error: 'Task not found.' }, { status: 404 });
    }
    const task = await db.updateAssignedStaffTaskStatus(result.staff.id, id, body.status);
    if (!task) return NextResponse.json({ error: 'Complete prerequisite tasks before changing this task status.' }, { status: 409 });
    await db.recordStaffAuditLog({
      actorType: 'staff',
      actorId: result.staff.id,
      actorName: result.staff.name,
      action: 'task.status_updated',
      entityType: 'task',
      entityId: id,
      summary: `${result.staff.name} changed “${task.title}” to ${task.status.replace('_', ' ')}.`,
      metadata: { status: task.status },
    });
    return NextResponse.json(task);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff task status update error:', error);
    return NextResponse.json({ error: 'Could not update the task.' }, { status: 500 });
  }
}
