import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');

export async function POST(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => ({}));
    const applicationIds = Array.isArray(body.applicationIds) ? body.applicationIds : [];
    const { id } = await params;
    const assigned = await db.assignCareerApplicationsToRecruiter(id, applicationIds);
    return NextResponse.json({ assignedCount: assigned.length, applicationIds: assigned });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not assign applicants.' }, { status: 500 });
  }
}
