import { NextResponse } from 'next/server';

const db = require('../../../../../../../backend/db');
const { requireAuth } = require('../../../../../../../lib/require-auth');
const { newId } = require('../../../../../../../lib/manage-helpers');

export async function GET(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const { id } = await params;
  return NextResponse.json(await db.listApplicantInterviews(id));
}

export async function POST(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const { id } = await params;
  const scheduledAt = String(body.scheduledAt || '');
  if (!scheduledAt || Number.isNaN(new Date(scheduledAt).getTime())) {
    return NextResponse.json({ error: 'Choose a valid interview date and time.' }, { status: 400 });
  }
  return NextResponse.json(await db.scheduleApplicantInterview({
    id: newId('applicant-interview'), applicationId: id,
    scheduledAt, interviewer: String(body.interviewer || '').trim(),
    location: String(body.location || '').trim(), notes: String(body.notes || '').trim(),
  }), { status: 201 });
}
