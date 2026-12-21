import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { normalizeCareerPosting } = require('../../../../../lib/careers');

export async function PUT(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    if (!await db.getCareerPosting(id)) return NextResponse.json({ error: 'Career posting not found.' }, { status: 404 });
    const body = await request.json().catch(() => null);
    const validated = normalizeCareerPosting(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const posting = await db.updateCareerPosting(id, validated.posting);
    return NextResponse.json(posting);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin career posting update error:', error);
    return NextResponse.json({ error: 'Could not update the career posting.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    const posting = await db.getCareerPosting(id);
    if (!posting) return NextResponse.json({ error: 'Career posting not found.' }, { status: 404 });
    await db.deleteCareerPosting(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin career posting deletion error:', error);
    return NextResponse.json({ error: 'Could not delete the career posting.' }, { status: 500 });
  }
}
