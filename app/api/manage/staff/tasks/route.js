import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const mailer = require('../../../../../backend/mailer');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { validateStaffTask } = require('../../../../../lib/staff-portal');
const { getStaffSiteUrl } = require('../../../../../lib/staff-site-url');
const { createAndSendStaffNotifications } = require('../../../../../lib/staff-notification-delivery');
const { newId } = require('../../../../../lib/manage-helpers');

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    const validated = validateStaffTask(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const task = await db.createStaffTask({ id: newId('staff-task'), ...validated.task });
    if (!task) return NextResponse.json({ error: 'Choose an active staff member or a team with active members.' }, { status: 400 });

    const assignees = await db.getStaffTaskAssignees(task.id);
    const portalUrl = new URL('/staff/portal', getStaffSiteUrl(request)).toString();
    const delivery = await createAndSendStaffNotifications({
      db,
      mailer,
      portalUrl,
      notifications: assignees.map((staff) => ({
        staffId: staff.id,
        type: 'task_assigned',
        title: `New task: ${task.title}`,
        body: `${task.priority.toUpperCase()} priority · ${task.category}\nDue: ${task.dueDate || 'No due date'}\nLead: ${task.ownerName || staff.name}\n\n${task.description}`,
        href: '/staff/portal',
        dedupeKey: `task-assigned:${task.id}:${staff.id}`,
      })),
    });
    await db.recordStaffAuditLog({
      actorType: 'admin',
      actorName: 'Administrator',
      action: 'task.assigned',
      entityType: 'task',
      entityId: task.id,
      summary: `Assigned “${task.title}” to ${task.assigneeName}.`,
      metadata: { priority: task.priority, category: task.category, ownerStaffId: task.ownerStaffId },
    });
    return NextResponse.json({
      task,
      emailsSent: delivery.emailsSent,
      emailSent: assignees.length > 0 && delivery.emailsSent === assignees.length,
      emailError: delivery.emailErrors
        ? `${delivery.emailErrors} of ${assignees.length} assignment emails could not be sent.`
        : '',
      notificationsCreated: delivery.notificationsCreated,
    }, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff task creation error:', error);
    return NextResponse.json({ error: 'Could not assign the staff task.' }, { status: 500 });
  }
}
