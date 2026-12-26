import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const mailer = require('../../../../../backend/mailer');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { validateStaffTask } = require('../../../../../lib/staff-portal');
const { getStaffSiteUrl } = require('../../../../../lib/staff-site-url');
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
    const deliveries = await Promise.all(assignees.map((staff) => mailer.sendStaffTaskAssignmentEmail({
      to: staff.email,
      name: staff.name,
      task,
      portalUrl: new URL('/staff/portal', getStaffSiteUrl(request)).toString(),
    })));
    const emailsSent = deliveries.filter((delivery) => delivery.ok).length;
    const emailErrors = deliveries.filter((delivery) => !delivery.ok);
    return NextResponse.json({
      task,
      emailsSent,
      emailSent: assignees.length > 0 && emailsSent === assignees.length,
      emailError: emailErrors.length
        ? `${emailErrors.length} of ${assignees.length} assignment emails could not be sent.`
        : '',
    }, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff task creation error:', error);
    return NextResponse.json({ error: 'Could not assign the staff task.' }, { status: 500 });
  }
}
