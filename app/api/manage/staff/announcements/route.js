import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { validateStaffAnnouncement } = require('../../../../../lib/staff-portal-tools');
const { newId } = require('../../../../../lib/manage-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    return NextResponse.json(await db.listStaffAnnouncements());
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff announcements admin list error:', error);
    return NextResponse.json({ error: 'Could not load staff announcements.' }, { status: 500 });
  }
}

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    const validated = validateStaffAnnouncement(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const announcement = await db.createStaffAnnouncement({
      id: newId('staff-announcement'),
      ...validated.announcement,
      createdBy: 'Administrator',
    });
    if (!announcement) return NextResponse.json({ error: 'The selected team was not found.' }, { status: 400 });
    return NextResponse.json(announcement, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff announcement creation error:', error);
    return NextResponse.json({ error: 'Could not create the staff announcement.' }, { status: 500 });
  }
}
