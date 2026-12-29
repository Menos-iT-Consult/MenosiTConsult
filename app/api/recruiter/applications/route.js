import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { requireRecruiterSession } = require('../../../../lib/recruiter-portal-auth');

export async function GET(request) {
  try {
    const session = await requireRecruiterSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    return NextResponse.json(await db.listRecruiterAssignedApplications(session.recruiter.id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not load assigned applicants.' }, { status: 500 });
  }
}
