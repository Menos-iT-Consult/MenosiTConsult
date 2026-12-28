import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { requireStaffSession } = require('../../../../../../lib/staff-portal-auth');

export async function POST(request, { params }) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const body = await request.json().catch(() => null);
    if (!Number.isInteger(body?.optionIndex) || body.optionIndex < 0 || body.optionIndex > 7) {
      return NextResponse.json({ error: 'Choose a poll option.' }, { status: 400 });
    }
    const { id } = await params;
    if (!await db.voteStaffPoll(id, session.staff.id, body.optionIndex)) {
      return NextResponse.json({ error: 'Poll is closed, this vote was already recorded, or the option is invalid.' }, { status: 409 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff poll vote error:', error);
    return NextResponse.json({ error: 'Could not record your vote.' }, { status: 500 });
  }
}
