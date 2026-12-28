import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const mailer = require('../../../../backend/mailer');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { requireStaffSession } = require('../../../../lib/staff-portal-auth');
const { validateStaffTask } = require('../../../../lib/staff-portal');
const { createAndSendStaffNotifications } = require('../../../../lib/staff-notification-delivery');
const { getStaffSiteUrl } = require('../../../../lib/staff-site-url');
const { newId } = require('../../../../lib/manage-helpers');

export async function GET(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const teams = await db.getStaffLeadTeamIds(session.staff.id);
    if (!teams.length) return NextResponse.json({ error: 'Team lead access is required.' }, { status: 403 });
    const tasks = await db.listStaffTasks();
    return NextResponse.json({
      teams,
      tasks: tasks.filter((task) => teams.some((team) => team.id === task.teamId)),
    });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Team lead workspace load error:', error);
    return NextResponse.json({ error: 'Could not load team tools.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const teams = await db.getStaffLeadTeamIds(session.staff.id);
    if (!teams.length) return NextResponse.json({ error: 'Team lead access is required.' }, { status: 403 });
    const body = await request.json().catch(() => null);
    const validated = validateStaffTask({
      ...body,
      staffId: '',
      teamId: String(body?.teamId || ''),
      ownerStaffId: session.staff.id,
      dependencyId: '',
      recurrence: '',
      templateId: '',
    });
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    if (!teams.some((team) => team.id === validated.task.teamId)) {
      return NextResponse.json({ error: 'You can only create tasks for your own team.' }, { status: 403 });
    }
    const task = await db.createStaffTask({ id: newId('staff-task'), ...validated.task });
    if (!task) return NextResponse.json({ error: 'Could not create a task for this team.' }, { status: 400 });
    const assignees = await db.getStaffTaskAssignees(task.id);
    const delivery = await createAndSendStaffNotifications({
      db, mailer,
      portalUrl: new URL('/staff/portal', getStaffSiteUrl(request)).toString(),
      notifications: assignees.filter((staff) => staff.id !== session.staff.id).map((staff) => ({
        staffId: staff.id,
        type: 'task_assigned',
        title: `New team task: ${task.title}`,
        body: `${task.priority.toUpperCase()} priority · ${task.category}\nDue: ${task.dueDate || 'No due date'}\n\n${task.description}`,
        href: '/staff/portal',
        dedupeKey: `team-lead-task:${task.id}:${staff.id}`,
      })),
    });
    await db.recordStaffAuditLog({
      actorType: 'staff', actorId: session.staff.id, actorName: session.staff.name,
      action: 'task.assigned', entityType: 'task', entityId: task.id,
      summary: `${session.staff.name} created a task for a team they lead.`,
      metadata: { teamId: task.teamId, priority: task.priority },
    });
    return NextResponse.json({
      ...task,
      emailsSent: delivery.emailsSent,
      emailErrors: delivery.emailErrors,
    }, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Team lead task creation error:', error);
    return NextResponse.json({ error: 'Could not create the team task.' }, { status: 500 });
  }
}
