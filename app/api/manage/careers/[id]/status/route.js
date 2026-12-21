import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { CAREER_STATUSES } = require('../../../../../../lib/careers');

export async function PATCH(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    if (!CAREER_STATUSES.has(body?.status)) {
      return NextResponse.json({ error: 'Status must be draft, published, or closed.' }, { status: 400 });
    }
    const { id } = await params;
    const posting = await db.setCareerPostingStatus(id, body.status);
    if (!posting) return NextResponse.json({ error: 'Career posting not found.' }, { status: 404 });
    return NextResponse.json(posting);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin career posting status update error:', error);
    return NextResponse.json({ error: 'Could not update the career posting status.' }, { status: 500 });
  }
}
