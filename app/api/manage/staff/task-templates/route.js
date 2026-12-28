import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { validateStaffTask } = require('../../../../../lib/staff-portal');
const { newId } = require('../../../../../lib/manage-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    return NextResponse.json(await db.listStaffTaskTemplates());
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff task templates load error:', error);
    return NextResponse.json({ error: 'Could not load task templates.' }, { status: 500 });
  }
}

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    const validated = validateStaffTask(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const template = await db.createStaffTaskTemplate({
      id: newId('staff-template'),
      ...validated.task,
      createdBy: 'Administrator',
    });
    if (!template) return NextResponse.json({ error: 'Choose an active staff member or a team lead in that team.' }, { status: 400 });
    return NextResponse.json(template, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff task template creation error:', error);
    return NextResponse.json({ error: 'Could not create the task template.' }, { status: 500 });
  }
}
