import { NextResponse } from 'next/server';

const db = require('../../../../../../../../backend/db');
const { requireAuth } = require('../../../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../../../lib/api-helpers');
const { staffFileResponse } = require('../../../../../../../../lib/staff-file-response');

export async function GET(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id: taskId, attachmentId } = await params;
    const file = await db.getStaffTaskAttachment(taskId, attachmentId);
    if (!file) return NextResponse.json({ error: 'Attachment not found.' }, { status: 404 });
    return staffFileResponse(file);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin task attachment download error:', error);
    return NextResponse.json({ error: 'Could not download the attachment.' }, { status: 500 });
  }
}
