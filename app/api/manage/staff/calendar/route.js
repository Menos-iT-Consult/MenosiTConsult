import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { validateStaffCalendarEvent } = require('../../../../../lib/staff-portal-tools');
const { newId } = require('../../../../../lib/manage-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    return NextResponse.json(await db.listStaffCalendarItems());
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff calendar admin load error:', error);
    return NextResponse.json({ error: 'Could not load the staff calendar.' }, { status: 500 });
  }
}

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    const validated = validateStaffCalendarEvent(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const event = await db.createStaffCalendarEvent({
      id: newId('staff-event'),
      ...validated.event,
      createdBy: 'Administrator',
    });
    if (!event) return NextResponse.json({ error: 'The selected team was not found.' }, { status: 400 });
    return NextResponse.json(event, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff calendar event creation error:', error);
    return NextResponse.json({ error: 'Could not create the calendar event.' }, { status: 500 });
  }
}
