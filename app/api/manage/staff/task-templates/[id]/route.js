import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const mailer = require('../../../../../../backend/mailer');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { createAndSendStaffNotifications } = require('../../../../../../lib/staff-notification-delivery');
const { getStaffSiteUrl } = require('../../../../../../lib/staff-site-url');

export async function DELETE(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    if (!await db.deleteStaffTaskTemplate(id)) return NextResponse.json({ error: 'Task template not found.' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff task template delete error:', error);
    return NextResponse.json({ error: 'Could not delete the task template.' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    const task = await db.createTaskFromStaffTemplate(id, `staff-task-${require('node:crypto').randomUUID()}`);
    if (!task) return NextResponse.json({ error: 'Task template not found or inactive.' }, { status: 404 });
    const assignees = await db.getStaffTaskAssignees(task.id);
    const delivery = await createAndSendStaffNotifications({
      db,
      mailer,
      portalUrl: new URL('/staff/portal', getStaffSiteUrl(request)).toString(),
      notifications: assignees.map((staff) => ({
        staffId: staff.id,
        type: 'task_assigned',
        title: `New task: ${task.title}`,
        body: `${task.priority.toUpperCase()} priority · ${task.category}\nDue: ${task.dueDate || 'No due date'}\n\n${task.description}`,
        href: '/staff/portal',
        dedupeKey: `template-task:${task.id}:${staff.id}`,
      })),
    });
    await db.recordStaffAuditLog({
      actorType: 'admin', actorName: 'Administrator',
      action: 'task.created_from_template', entityType: 'task',
      entityId: task.id, summary: `Created “${task.title}” from a task template.`,
      metadata: { templateId: id },
    });
    return NextResponse.json({
      task,
      emailsSent: delivery.emailsSent,
      emailSent: assignees.length > 0 && delivery.emailsSent === assignees.length,
      emailErrors: delivery.emailErrors,
    }, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff task template run error:', error);
    return NextResponse.json({ error: 'Could not create a task from this template.' }, { status: 500 });
  }
}
