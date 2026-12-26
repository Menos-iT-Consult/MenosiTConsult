import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const mailer = require('../../../../../../backend/mailer');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { validateStaffComment } = require('../../../../../../lib/staff-portal-tools');
const { requireStaffSession } = require('../../../../../../lib/staff-portal-auth');
const { createAndSendStaffNotifications } = require('../../../../../../lib/staff-notification-delivery');
const { getStaffSiteUrl } = require('../../../../../../lib/staff-site-url');
const { newId } = require('../../../../../../lib/manage-helpers');

export async function GET(request, { params }) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const { id } = await params;
    if (!await db.canStaffAccessTask(session.staff.id, id)) return NextResponse.json({ error: 'Task not found.' }, { status: 404 });
    return NextResponse.json(await db.listStaffTaskComments(id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff task comments load error:', error);
    return NextResponse.json({ error: 'Could not load task comments.' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const body = await request.json().catch(() => null);
    const validated = validateStaffComment(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const { id: taskId } = await params;
    const comment = await db.addStaffTaskComment({
      id: newId('staff-comment'),
      taskId,
      staffId: session.staff.id,
      authorName: session.staff.name,
      body: validated.body,
    });
    if (!comment) return NextResponse.json({ error: 'Task not found.' }, { status: 404 });
    const recipients = (await db.getStaffTaskAssignees(taskId)).filter((staff) => staff.id !== session.staff.id);
    const delivery = await createAndSendStaffNotifications({
      db,
      mailer,
      portalUrl: new URL('/staff/portal', getStaffSiteUrl(request)).toString(),
      notifications: recipients.map((staff) => ({
        staffId: staff.id,
        type: 'task_comment',
        title: `New comment on ${comment.taskTitle || 'a shared task'}`,
        body: `${session.staff.name} commented: ${validated.body}`,
        href: '/staff/portal',
        dedupeKey: `task-comment:${comment.id}:${staff.id}`,
      })),
    });
    await db.recordStaffAuditLog({
      actorType: 'staff',
      actorId: session.staff.id,
      actorName: session.staff.name,
      action: 'task.comment_added',
      entityType: 'task',
      entityId: taskId,
      summary: `${session.staff.name} commented on a task.`,
      metadata: { commentId: comment.id },
    });
    return NextResponse.json({ ...comment, emailErrors: delivery.emailErrors }, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff task comment creation error:', error);
    return NextResponse.json({ error: 'Could not add your comment.' }, { status: 500 });
  }
}
