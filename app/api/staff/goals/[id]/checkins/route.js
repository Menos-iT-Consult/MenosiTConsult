import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { requireStaffSession } = require('../../../../../../lib/staff-portal-auth');
const { validateStaffGoalCheckin } = require('../../../../../../lib/staff-portal-tools');
const { newId } = require('../../../../../../lib/manage-helpers');

export async function POST(request, { params }) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const validated = validateStaffGoalCheckin(await request.json().catch(() => null));
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const { id } = await params;
    const checkin = await db.createStaffGoalCheckin({ id: newId('staff-goal-checkin'), goalId: id, staffId: session.staff.id, ...validated.checkin });
    if (!checkin) return NextResponse.json({ error: 'Goal not found.' }, { status: 404 });
    return NextResponse.json(checkin, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff goal check-in error:', error);
    return NextResponse.json({ error: 'Could not record goal progress.' }, { status: 500 });
  }
}
