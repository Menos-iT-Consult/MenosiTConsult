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
    if (!task) return NextResponse.json({ error: 'Choose an active staff member.' }, { status: 400 });

    const email = await mailer.sendStaffTaskAssignmentEmail({
      to: task.staffEmail,
      name: task.staffName,
      task,
      portalUrl: new URL('/staff/portal', getStaffSiteUrl(request)).toString(),
    });
    return NextResponse.json({ task, emailSent: email.ok, emailError: email.error }, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff task creation error:', error);
    return NextResponse.json({ error: 'Could not assign the staff task.' }, { status: 500 });
  }
}
