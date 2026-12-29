import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { requireRecruiterSession } = require('../../../../../lib/recruiter-portal-auth');
const { isCareerApplicationStatus } = require('../../../../../lib/careers');

export async function GET(request, { params }) {
  try {
    const session = await requireRecruiterSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const { id } = await params;
    const application = await db.getRecruiterApplication(session.recruiter.id, id);
    if (!application) return NextResponse.json({ error: 'Applicant not found or not assigned to you.' }, { status: 404 });
    return NextResponse.json(application);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not load the applicant.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const session = await requireRecruiterSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const body = await request.json().catch(() => ({}));
    if (!isCareerApplicationStatus(body.status)) return NextResponse.json({ error: 'Choose a valid application stage.' }, { status: 400 });
    const { id } = await params;
    const updated = await db.updateRecruiterApplicationStatus(session.recruiter.id, id, body.status);
    if (!updated) return NextResponse.json({ error: 'Applicant not found or not assigned to you.' }, { status: 404 });
    return NextResponse.json(updated);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not update the applicant.' }, { status: 500 });
  }
}
