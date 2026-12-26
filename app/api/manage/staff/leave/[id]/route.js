import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const mailer = require('../../../../../../backend/mailer');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { createAndSendStaffNotifications } = require('../../../../../../lib/staff-notification-delivery');
const { getStaffSiteUrl } = require('../../../../../../lib/staff-site-url');

export async function PATCH(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    if (!['approved', 'rejected'].includes(body?.status)) {
      return NextResponse.json({ error: 'Choose approved or rejected.' }, { status: 400 });
    }
    const reviewNote = String(body.reviewNote || '').trim();
    if (reviewNote.length > 1000) return NextResponse.json({ error: 'Review note must be 1,000 characters or fewer.' }, { status: 400 });
    const { id } = await params;
    const requestRow = await db.reviewStaffLeaveRequest(id, body.status, 'Administrator', reviewNote);
    if (!requestRow) return NextResponse.json({ error: 'Pending leave request not found.' }, { status: 404 });
    const staff = await db.getStaffPortalAccount(requestRow.staffId);
    const delivery = await createAndSendStaffNotifications({
      db,
      mailer,
      portalUrl: new URL('/staff/portal', getStaffSiteUrl(request)).toString(),
      notifications: staff ? [{
        staffId: staff.id,
        type: 'leave_decision',
        title: `Leave request ${requestRow.status}`,
        body: `Your leave request for ${requestRow.startDate} to ${requestRow.endDate} was ${requestRow.status}.${reviewNote ? `\nAdmin note: ${reviewNote}` : ''}`,
        href: '/staff/portal',
        dedupeKey: `leave-decision:${requestRow.id}:${requestRow.status}`,
      }] : [],
    });
    await db.recordStaffAuditLog({
      actorType: 'admin',
      actorName: 'Administrator',
      action: `leave.${requestRow.status}`,
      entityType: 'leave_request',
      entityId: requestRow.id,
      summary: `${requestRow.status === 'approved' ? 'Approved' : 'Rejected'} leave for ${staff?.name || requestRow.staffId} (${requestRow.startDate} to ${requestRow.endDate}).`,
      metadata: { hasReviewNote: Boolean(reviewNote) },
    });
    return NextResponse.json({ ...requestRow, emailSent: delivery.emailsSent > 0, emailErrors: delivery.emailErrors });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff leave review error:', error);
    return NextResponse.json({ error: 'Could not review the leave request.' }, { status: 500 });
  }
}
