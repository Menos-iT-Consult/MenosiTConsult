import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const mailer = require('../../../../../../backend/mailer');
const { createAndSendStaffNotifications } = require('../../../../../../lib/staff-notification-delivery');
const { getStaffSiteUrl } = require('../../../../../../lib/staff-site-url');

export async function PATCH(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    if (!['approved', 'rejected'].includes(body?.status)) return NextResponse.json({ error: 'Choose approved or rejected.' }, { status: 400 });
    const note = String(body.note || '').trim();
    if (note.length > 1000) return NextResponse.json({ error: 'Review note must be 1,000 characters or fewer.' }, { status: 400 });
    const { id } = await params;
    const item = await db.reviewStaffRequest(id, body.status, 'Administrator', note);
    if (!item) return NextResponse.json({ error: 'Pending request not found.' }, { status: 404 });
    const notifications = await createAndSendStaffNotifications({
      db, mailer,
      portalUrl: new URL('/staff/portal', getStaffSiteUrl(request)).toString(),
      notifications: [{
        staffId: item.staffId, type: 'request_decision',
        title: `Your ${item.requestType} request was ${item.status}`,
        body: `${item.title}: ${item.status}.${note ? `\nAdmin note: ${note}` : ''}`,
        href: '/staff/portal', dedupeKey: `staff-request:${item.id}:${item.status}`,
      }],
    });
    await db.recordStaffAuditLog({
      actorType: 'admin', actorName: 'Administrator',
      action: `request.${item.status}`, entityType: 'staff_request',
      entityId: item.id, summary: `${item.status === 'approved' ? 'Approved' : 'Rejected'} a staff ${item.requestType} request.`,
      metadata: { hasReviewNote: Boolean(note) },
    });
    return NextResponse.json({ ...item, emailErrors: notifications.emailErrors });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff request review error:', error);
    return NextResponse.json({ error: 'Could not review the staff request.' }, { status: 500 });
  }
}
