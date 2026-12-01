import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { normalizeTeamMember } = require('../../../../../lib/team-content');

export async function PUT(request, { params }) {
  if (!(await requireAuth(request))) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }
  try {
    const { id } = await params;
    const existing = await db.getTeamMember(id);
    if (!existing) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
    const body = await request.json();
    const { member, errors } = normalizeTeamMember(body || {}, existing);
    if (errors.length) return NextResponse.json({ error: errors.join(' ') }, { status: 400 });
    const updated = await db.updateTeamMember(id, member);
    if (!updated) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
    }
    const noDb = noDbErrorResponse(err);
    if (noDb) return noDb;
    console.error(err);
    return NextResponse.json({ error: 'Failed to update team member.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  if (!(await requireAuth(request))) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }
  try {
    const { id } = await params;
    const existing = await db.getTeamMember(id);
    if (!existing) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
    await db.deleteTeamMember(id);
    return NextResponse.json({ success: true });
  } catch (err) {
    const noDb = noDbErrorResponse(err);
    if (noDb) return noDb;
    console.error(err);
    return NextResponse.json({ error: 'Failed to delete team member.' }, { status: 500 });
  }
}
