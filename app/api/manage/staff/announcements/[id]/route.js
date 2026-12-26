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
    if (typeof body?.published !== 'boolean') {
      return NextResponse.json({ error: 'Published must be true or false.' }, { status: 400 });
    }
    const { id } = await params;
    const announcement = await db.setStaffAnnouncementPublished(id, body.published);
    if (!announcement) return NextResponse.json({ error: 'Announcement not found.' }, { status: 404 });
    const recipients = announcement.published
      ? await db.getStaffNotificationRecipients(announcement.teamId)
      : [];
    const delivery = await createAndSendStaffNotifications({
      db,
      mailer,
      portalUrl: new URL('/staff/portal', getStaffSiteUrl(request)).toString(),
      notifications: recipients.map((staff) => ({
        staffId: staff.id,
        type: 'announcement',
        title: `Announcement: ${announcement.title}`,
        body: announcement.body,
        href: '/staff/portal',
        dedupeKey: `announcement:${announcement.id}:${announcement.updatedAt}:${staff.id}`,
      })),
    });
    await db.recordStaffAuditLog({
      actorType: 'admin',
      actorName: 'Administrator',
      action: announcement.published ? 'announcement.published' : 'announcement.unpublished',
      entityType: 'announcement',
      entityId: announcement.id,
      summary: `${announcement.published ? 'Published' : 'Unpublished'} announcement “${announcement.title}”.`,
      metadata: { teamId: announcement.teamId },
    });
    return NextResponse.json({ ...announcement, emailErrors: delivery.emailErrors });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff announcement update error:', error);
    return NextResponse.json({ error: 'Could not update the staff announcement.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    if (!await db.deleteStaffAnnouncement(id)) return NextResponse.json({ error: 'Announcement not found.' }, { status: 404 });
    await db.recordStaffAuditLog({
      actorType: 'admin',
      actorName: 'Administrator',
      action: 'announcement.deleted',
      entityType: 'announcement',
      entityId: id,
      summary: 'Deleted a staff announcement.',
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff announcement delete error:', error);
    return NextResponse.json({ error: 'Could not delete the staff announcement.' }, { status: 500 });
  }
}
