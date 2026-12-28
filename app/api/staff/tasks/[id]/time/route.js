import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { requireStaffSession } = require('../../../../../../lib/staff-portal-auth');
const { newId } = require('../../../../../../lib/manage-helpers');

export async function POST(request, { params }) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const body = await request.json().catch(() => ({}));
    if (!['start', 'stop'].includes(body.action)) {
      return NextResponse.json({ error: 'Choose start or stop.' }, { status: 400 });
    }
    const { id: taskId } = await params;
    if (body.action === 'start') {
      if (!await db.canStaffAccessTask(session.staff.id, taskId)) {
        return NextResponse.json({ error: 'Task not found.' }, { status: 404 });
      }
      const entry = await db.startStaffTaskTimer({ id: newId('staff-time'), staffId: session.staff.id, taskId });
      if (!entry) return NextResponse.json({ error: 'Task is already complete or waiting on a prerequisite.' }, { status: 409 });
      await db.recordStaffAuditLog({
        actorType: 'staff',
        actorId: session.staff.id,
        actorName: session.staff.name,
        action: 'task.timer_started',
        entityType: 'task',
        entityId: taskId,
        summary: `${session.staff.name} started tracking time on a task.`,
      });
      return NextResponse.json({ success: true, startedAt: new Date(entry.started_at).toISOString() }, { status: 201 });
    }
    const note = String(body.note || '').trim();
    if (note.length > 500) return NextResponse.json({ error: 'Time note must be 500 characters or fewer.' }, { status: 400 });
    const entry = await db.stopStaffTaskTimer({ staffId: session.staff.id, taskId, note });
    if (!entry) return NextResponse.json({ error: 'No running timer was found for this task.' }, { status: 404 });
    await db.recordStaffAuditLog({
      actorType: 'staff',
      actorId: session.staff.id,
      actorName: session.staff.name,
      action: 'task.timer_stopped',
      entityType: 'task',
      entityId: taskId,
      summary: `${session.staff.name} stopped tracking time on a task.`,
      metadata: { noteAdded: Boolean(note) },
    });
    return NextResponse.json({ success: true, endedAt: new Date(entry.ended_at).toISOString() });
  } catch (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'Stop your running timer before starting another.' }, { status: 409 });
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff task time tracking error:', error);
    return NextResponse.json({ error: 'Could not update task time.' }, { status: 500 });
  }
}
