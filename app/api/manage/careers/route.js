import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { requireAuth } = require('../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { normalizeCareerPosting } = require('../../../../lib/careers');
const { newId } = require('../../../../lib/manage-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    return NextResponse.json(await db.listCareerPostings({ includeApplicationCounts: true }));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin career postings load error:', error);
    return NextResponse.json({ error: 'Could not load career postings.' }, { status: 500 });
  }
}

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    const validated = normalizeCareerPosting(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    return NextResponse.json(await db.createCareerPosting({
      id: newId('career'),
      ...validated.posting,
    }), { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin career posting creation error:', error);
    return NextResponse.json({ error: 'Could not create the career posting.' }, { status: 500 });
  }
}
