import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { requireRecruiterSession } = require('../../../../../../lib/recruiter-portal-auth');

export async function PATCH(request, { params }) {
  try {
    const session = await requireRecruiterSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const { id } = await params;
    if (!await db.completeRecruiterTask(session.recruiter.id, id)) {
      return NextResponse.json({ error: 'Task not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not complete recruiter task.' }, { status: 500 });
  }
}
