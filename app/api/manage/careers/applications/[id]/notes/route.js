import { NextResponse } from 'next/server';

const db = require('../../../../../../../backend/db');
const { requireAuth } = require('../../../../../../../lib/require-auth');
const { newId } = require('../../../../../../../lib/manage-helpers');

export async function GET(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const { id } = await params;
  return NextResponse.json(await db.listApplicantNotes(id));
}

export async function POST(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const note = String(body.note || '').trim();
  if (!note) return NextResponse.json({ error: 'Enter a note.' }, { status: 400 });
  const { id } = await params;
  return NextResponse.json(await db.addApplicantNote({
    id: newId('applicant-note'), applicationId: id, author: 'Administrator', note,
  }), { status: 201 });
}
