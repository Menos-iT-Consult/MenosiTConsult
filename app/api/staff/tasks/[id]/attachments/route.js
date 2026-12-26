import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { validateStaffFile } = require('../../../../../../lib/staff-portal-tools');
const { requireStaffSession } = require('../../../../../../lib/staff-portal-auth');
const { newId } = require('../../../../../../lib/manage-helpers');

export async function GET(request, { params }) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const { id } = await params;
    if (!await db.canStaffAccessTask(session.staff.id, id)) return NextResponse.json({ error: 'Task not found.' }, { status: 404 });
    return NextResponse.json(await db.listStaffTaskAttachments(id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff task attachment list error:', error);
    return NextResponse.json({ error: 'Could not load task attachments.' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const form = await request.formData();
    const file = form.get('file');
    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json({ error: 'Choose a file to attach.' }, { status: 400 });
    }
    const validated = validateStaffFile(file.name, file.type, file.size);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const { id: taskId } = await params;
    const attachment = await db.addStaffTaskAttachment({
      id: newId('staff-attachment'),
      taskId,
      staffId: session.staff.id,
      fileName: validated.file.name,
      contentType: validated.file.contentType,
      bytes: Buffer.from(await file.arrayBuffer()),
    });
    if (!attachment) return NextResponse.json({ error: 'Task not found.' }, { status: 404 });
    await db.recordStaffAuditLog({
      actorType: 'staff',
      actorId: session.staff.id,
      actorName: session.staff.name,
      action: 'task.attachment_added',
      entityType: 'task',
      entityId: taskId,
      summary: `${session.staff.name} uploaded an attachment to a task.`,
      metadata: { attachmentId: attachment.id },
    });
    return NextResponse.json(attachment, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff task attachment upload error:', error);
    return NextResponse.json({ error: 'Could not upload the task attachment.' }, { status: 500 });
  }
}
