import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');

export async function PATCH(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    if (!['approved', 'rejected'].includes(body?.status)) {
      return NextResponse.json({ error: 'Choose approved or rejected.' }, { status: 400 });
    }
    const reviewNote = String(body.reviewNote || '').trim();
    if (reviewNote.length > 1000) return NextResponse.json({ error: 'Review note must be 1,000 characters or fewer.' }, { status: 400 });
    const { id } = await params;
    const requestRow = await db.reviewStaffLeaveRequest(id, body.status, 'Administrator', reviewNote);
    if (!requestRow) return NextResponse.json({ error: 'Pending leave request not found.' }, { status: 404 });
    return NextResponse.json(requestRow);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff leave review error:', error);
    return NextResponse.json({ error: 'Could not review the leave request.' }, { status: 500 });
  }
}
