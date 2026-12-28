import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { requireStaffSession } = require('../../../../lib/staff-portal-auth');
const { validateStaffGoal } = require('../../../../lib/staff-portal-tools');
const { newId } = require('../../../../lib/manage-helpers');

export async function GET(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const teams = await db.getStaffLeadTeamIds(session.staff.id);
    return NextResponse.json(await db.listStaffGoals(session.staff.id, teams.map((team) => team.id)));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff goals load error:', error);
    return NextResponse.json({ error: 'Could not load goals.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const validated = validateStaffGoal(await request.json().catch(() => null));
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const goal = await db.createStaffGoal({ id: newId('staff-goal'), staffId: session.staff.id, ...validated.goal });
    await db.recordStaffAuditLog({
      actorType: 'staff', actorId: session.staff.id, actorName: session.staff.name,
      action: 'goal.created', entityType: 'goal', entityId: goal.id,
      summary: `${session.staff.name} created a development goal.`,
    });
    return NextResponse.json(goal, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff goal creation error:', error);
    return NextResponse.json({ error: 'Could not create your goal.' }, { status: 500 });
  }
}
