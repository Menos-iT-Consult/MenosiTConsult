import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { requireRecruiterSession } = require('../../../../../../lib/recruiter-portal-auth');

export async function GET(request, { params }) {
  try {
    const session = await requireRecruiterSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const { id } = await params;
    const resume = await db.getRecruiterApplicationResume(session.recruiter.id, id);
    if (!resume) return NextResponse.json({ error: 'Resume not found or not assigned to you.' }, { status: 404 });
    return new NextResponse(resume.bytes, {
      headers: {
        'Content-Type': resume.contentType || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${resume.filename || 'resume'}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not load the resume.' }, { status: 500 });
  }
}
