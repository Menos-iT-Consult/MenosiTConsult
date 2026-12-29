import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');

export async function PATCH(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => ({}));
    if (!['active', 'disabled'].includes(body.status)) return NextResponse.json({ error: 'Choose a valid intern status.' }, { status: 400 });
    const { id } = await params;
    const account = await db.setInternAccountStatus(id, body.status);
    if (!account) return NextResponse.json({ error: 'Intern account not found.' }, { status: 404 });
    return NextResponse.json(account);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Intern status update error:', error);
    return NextResponse.json({ error: 'Could not update the intern account.' }, { status: 500 });
  }
}
