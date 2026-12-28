import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { requireStaffSession } = require('../../../../../lib/staff-portal-auth');

export async function PATCH(request, { params }) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const body = await request.json().catch(() => null);
    if (!['active', 'completed', 'paused'].includes(body?.status)) {
      return NextResponse.json({ error: 'Choose active, completed, or paused.' }, { status: 400 });
    }
    const { id } = await params;
    const goal = await db.updateStaffGoalStatus(id, session.staff.id, body.status);
    if (!goal) return NextResponse.json({ error: 'Goal not found.' }, { status: 404 });
    return NextResponse.json(goal);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff goal update error:', error);
    return NextResponse.json({ error: 'Could not update the goal.' }, { status: 500 });
  }
}
