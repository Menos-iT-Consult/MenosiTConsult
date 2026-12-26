import { NextResponse } from 'next/server';

const db = require('../../../../../../../backend/db');
const { requireAuth } = require('../../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../../lib/api-helpers');
const { validateStaffFile } = require('../../../../../../../lib/staff-portal-tools');
const { newId } = require('../../../../../../../lib/manage-helpers');

export async function GET(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    return NextResponse.json(await db.listStaffTaskAttachments(id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin task attachment list error:', error);
    return NextResponse.json({ error: 'Could not load task attachments.' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const form = await request.formData();
    const file = form.get('file');
    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json({ error: 'Choose a file to attach.' }, { status: 400 });
    }
    const validated = validateStaffFile(file.name, file.type, file.size);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const { id: taskId } = await params;
    const attachment = await db.addAdminStaffTaskAttachment({
      id: newId('staff-attachment'),
      taskId,
      adminName: 'Administrator',
      fileName: validated.file.name,
      contentType: validated.file.contentType,
      bytes: Buffer.from(await file.arrayBuffer()),
    });
    if (!attachment) return NextResponse.json({ error: 'Task not found.' }, { status: 404 });
    await db.recordStaffAuditLog({
      actorType: 'admin',
      actorName: 'Administrator',
      action: 'task.attachment_added',
      entityType: 'task',
      entityId: taskId,
      summary: 'Administrator uploaded an attachment to a staff task.',
      metadata: { attachmentId: attachment.id },
    });
    return NextResponse.json(attachment, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin task attachment upload error:', error);
    return NextResponse.json({ error: 'Could not upload the task attachment.' }, { status: 500 });
  }
}
