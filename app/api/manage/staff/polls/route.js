import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { validateStaffPoll } = require('../../../../../lib/staff-portal-tools');
const { newId } = require('../../../../../lib/manage-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    return NextResponse.json(await db.listStaffPolls());
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin staff polls load error:', error);
    return NextResponse.json({ error: 'Could not load polls.' }, { status: 500 });
  }
}

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const validated = validateStaffPoll(await request.json().catch(() => null));
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const poll = await db.createStaffPoll({ id: newId('staff-poll'), ...validated.poll, createdBy: 'Administrator' });
    await db.recordStaffAuditLog({
      actorType: 'admin', actorName: 'Administrator',
      action: 'poll.created', entityType: 'poll', entityId: poll.id,
      summary: 'Created a staff poll.',
    });
    return NextResponse.json(poll, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff poll creation error:', error);
    return NextResponse.json({ error: 'Could not create the poll.' }, { status: 500 });
  }
}
