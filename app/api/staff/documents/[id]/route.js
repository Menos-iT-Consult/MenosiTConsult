import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { requireStaffSession } = require('../../../../../lib/staff-portal-auth');
const { staffFileResponse } = require('../../../../../lib/staff-file-response');

export async function GET(request, { params }) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const { id } = await params;
    const file = await db.getStaffDocumentFile(id);
    if (!file) return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    return staffFileResponse(file);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff document download error:', error);
    return NextResponse.json({ error: 'Could not download the document.' }, { status: 500 });
  }
}
