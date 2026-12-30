import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { requireRecruiterSession } = require('../../../../lib/recruiter-portal-auth');
const { newId } = require('../../../../lib/manage-helpers');

export async function GET(request) {
  try {
    const session = await requireRecruiterSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    return NextResponse.json(await db.listRecruiterTasks(session.recruiter.id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not load recruiter tasks.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await requireRecruiterSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const body = await request.json().catch(() => ({}));
    const title = String(body.title || '').trim();
    if (!title || title.length > 160) return NextResponse.json({ error: 'Enter a task title.' }, { status: 400 });
    const task = await db.createRecruiterTask({
      id: newId('recruiter-task'),
      recruiterId: session.recruiter.id,
      applicationId: String(body.applicationId || ''),
      title,
      description: String(body.description || '').trim().slice(0, 2000),
      dueAt: String(body.dueAt || ''),
    });
    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not create recruiter task.' }, { status: 500 });
  }
}
