import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const mailer = require('../../../../../backend/mailer');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { validateStaffDocument, validateStaffFile } = require('../../../../../lib/staff-portal-tools');
const { createAndSendStaffNotifications } = require('../../../../../lib/staff-notification-delivery');
const { getStaffSiteUrl } = require('../../../../../lib/staff-site-url');
const { newId } = require('../../../../../lib/manage-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    return NextResponse.json(await db.listStaffDocuments());
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin staff documents list error:', error);
    return NextResponse.json({ error: 'Could not load shared documents.' }, { status: 500 });
  }
}

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const form = await request.formData();
    const details = validateStaffDocument({
      title: form.get('title'),
      category: form.get('category'),
    });
    if (details.error) return NextResponse.json({ error: details.error }, { status: 400 });
    const file = form.get('file');
    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json({ error: 'Choose a document file.' }, { status: 400 });
    }
    const validFile = validateStaffFile(file.name, file.type, file.size);
    if (validFile.error) return NextResponse.json({ error: validFile.error }, { status: 400 });
    const bytes = Buffer.from(await file.arrayBuffer());
    const document = await db.createStaffDocument({
      id: newId('staff-document'),
      ...details.document,
      fileName: validFile.file.name,
      contentType: validFile.file.contentType,
      bytes,
      uploadedBy: 'Administrator',
    });
    const recipients = await db.getStaffNotificationRecipients();
    const delivery = await createAndSendStaffNotifications({
      db,
      mailer,
      portalUrl: new URL('/staff/portal', getStaffSiteUrl(request)).toString(),
      notifications: recipients.map((staff) => ({
        staffId: staff.id,
        type: 'document_shared',
        title: `New shared document: ${document.title}`,
        body: `${document.category} · ${document.fileName}`,
        href: '/staff/portal',
        dedupeKey: `shared-document:${document.id}:${staff.id}`,
      })),
    });
    await db.recordStaffAuditLog({
      actorType: 'admin',
      actorName: 'Administrator',
      action: 'document.shared',
      entityType: 'document',
      entityId: document.id,
      summary: `Shared document “${document.title}”.`,
      metadata: { category: document.category, byteSize: document.byteSize },
    });
    return NextResponse.json({ ...document, emailErrors: delivery.emailErrors }, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff document upload error:', error);
    return NextResponse.json({ error: 'Could not upload the shared document.' }, { status: 500 });
  }
}
