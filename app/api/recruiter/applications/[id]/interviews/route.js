import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { requireRecruiterSession } = require('../../../../../../lib/recruiter-portal-auth');
const { newId } = require('../../../../../../lib/manage-helpers');

export async function GET(request, { params }) {
  try {
    const session = await requireRecruiterSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const { id } = await params;
    if (!await db.recruiterCanAccessApplication(session.recruiter.id, id)) return NextResponse.json({ error: 'Applicant not assigned to you.' }, { status: 404 });
    return NextResponse.json(await db.listApplicantInterviews(id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not load interviews.' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const session = await requireRecruiterSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const { id } = await params;
    if (!await db.recruiterCanAccessApplication(session.recruiter.id, id)) return NextResponse.json({ error: 'Applicant not assigned to you.' }, { status: 404 });
    const body = await request.json().catch(() => ({}));
    if (!body.scheduledAt || Number.isNaN(new Date(body.scheduledAt).getTime())) {
      return NextResponse.json({ error: 'Choose a valid interview date and time.' }, { status: 400 });
    }
    const interview = await db.scheduleApplicantInterview({
      id: newId('applicant-interview'),
      applicationId: id,
      scheduledAt: body.scheduledAt,
      interviewer: String(body.interviewer || session.recruiter.name).trim(),
      location: String(body.location || '').trim(),
      notes: String(body.notes || '').trim(),
    });
    return NextResponse.json(interview, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not schedule the interview.' }, { status: 500 });
  }
}
