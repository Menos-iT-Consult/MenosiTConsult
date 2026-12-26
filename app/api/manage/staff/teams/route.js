import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { validateStaffTeam } = require('../../../../../lib/staff-portal-tools');
const { newId } = require('../../../../../lib/manage-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    return NextResponse.json(await db.listStaffTeams());
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff teams list error:', error);
    return NextResponse.json({ error: 'Could not load staff teams.' }, { status: 500 });
  }
}

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    const validated = validateStaffTeam(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const team = await db.saveStaffTeam({ id: newId('staff-team'), ...validated.team });
    if (!team) return NextResponse.json({ error: 'All team members must have active staff accounts.' }, { status: 400 });
    return NextResponse.json(team, { status: 201 });
  } catch (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'A team already uses this name.' }, { status: 409 });
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff team creation error:', error);
    return NextResponse.json({ error: 'Could not create the staff team.' }, { status: 500 });
  }
}
