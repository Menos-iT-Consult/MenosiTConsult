import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { validateStaffTeam } = require('../../../../../../lib/staff-portal-tools');

export async function PUT(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    if (!(await db.listStaffTeams()).some((team) => team.id === id)) {
      return NextResponse.json({ error: 'Staff team not found.' }, { status: 404 });
    }
    const body = await request.json().catch(() => null);
    const validated = validateStaffTeam(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const team = await db.saveStaffTeam({ id, ...validated.team });
    if (!team) return NextResponse.json({ error: 'All team members must have active staff accounts.' }, { status: 400 });
    return NextResponse.json(team);
  } catch (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'A team already uses this name.' }, { status: 409 });
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff team update error:', error);
    return NextResponse.json({ error: 'Could not update the staff team.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    const deleted = await db.deleteStaffTeam(id);
    if (!deleted) return NextResponse.json({ error: 'Staff team not found.' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error.code === '23503') {
      return NextResponse.json({ error: 'Remove or reassign this team’s tasks before deleting it.' }, { status: 409 });
    }
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff team deletion error:', error);
    return NextResponse.json({ error: 'Could not delete the staff team.' }, { status: 500 });
  }
}
