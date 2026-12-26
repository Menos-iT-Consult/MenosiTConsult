import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');

export async function DELETE(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    if (!await db.deleteStaffDocument(id)) return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    await db.recordStaffAuditLog({
      actorType: 'admin',
      actorName: 'Administrator',
      action: 'document.deleted',
      entityType: 'document',
      entityId: id,
      summary: 'Deleted a shared staff document.',
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff document delete error:', error);
    return NextResponse.json({ error: 'Could not delete the shared document.' }, { status: 500 });
  }
}

export async function GET(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    const file = await db.getStaffDocumentFile(id);
    if (!file) return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    const { staffFileResponse } = require('../../../../../../lib/staff-file-response');
    return staffFileResponse(file);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin staff document download error:', error);
    return NextResponse.json({ error: 'Could not download the document.' }, { status: 500 });
  }
}
