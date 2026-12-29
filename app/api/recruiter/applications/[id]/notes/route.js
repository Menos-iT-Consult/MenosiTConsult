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
    return NextResponse.json(await db.listApplicantNotes(id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not load notes.' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const session = await requireRecruiterSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const { id } = await params;
    if (!await db.recruiterCanAccessApplication(session.recruiter.id, id)) return NextResponse.json({ error: 'Applicant not assigned to you.' }, { status: 404 });
    const body = await request.json().catch(() => ({}));
    const note = String(body.note || '').trim();
    if (!note || note.length > 5000) return NextResponse.json({ error: 'Enter a note of 1 to 5,000 characters.' }, { status: 400 });
    return NextResponse.json(await db.addApplicantNote({
      id: newId('applicant-note'), applicationId: id, author: session.recruiter.name, note,
    }), { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not add the note.' }, { status: 500 });
  }
}
