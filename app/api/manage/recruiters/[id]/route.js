import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');

export async function PATCH(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => ({}));
    if (!['active', 'disabled'].includes(body.status)) {
      return NextResponse.json({ error: 'Choose a valid recruiter status.' }, { status: 400 });
    }
    const { id } = await params;
    const account = await db.setRecruiterAccountStatus(id, body.status);
    if (!account) return NextResponse.json({ error: 'Recruiter account not found.' }, { status: 404 });
    return NextResponse.json(account);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not update recruiter access.' }, { status: 500 });
  }
}
