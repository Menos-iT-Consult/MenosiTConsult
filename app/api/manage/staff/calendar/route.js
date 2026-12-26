import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const mailer = require('../../../../../backend/mailer');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { validateStaffCalendarEvent } = require('../../../../../lib/staff-portal-tools');
const { createAndSendStaffNotifications } = require('../../../../../lib/staff-notification-delivery');
const { getStaffSiteUrl } = require('../../../../../lib/staff-site-url');
const { newId } = require('../../../../../lib/manage-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    return NextResponse.json(await db.listStaffCalendarItems());
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff calendar admin load error:', error);
    return NextResponse.json({ error: 'Could not load the staff calendar.' }, { status: 500 });
  }
}

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    const validated = validateStaffCalendarEvent(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const event = await db.createStaffCalendarEvent({
      id: newId('staff-event'),
      ...validated.event,
      createdBy: 'Administrator',
    });
    if (!event) return NextResponse.json({ error: 'The selected team was not found.' }, { status: 400 });
    const recipients = await db.getStaffNotificationRecipients(event.team_id || '');
    const delivery = await createAndSendStaffNotifications({
      db,
      mailer,
      portalUrl: new URL('/staff/portal', getStaffSiteUrl(request)).toString(),
      notifications: recipients.map((staff) => ({
        staffId: staff.id,
        type: 'calendar_event',
        title: `Calendar event: ${event.title}`,
        body: `Event scheduled from ${String(event.start_date).slice(0, 10)} to ${String(event.end_date).slice(0, 10)}.${event.details ? `\n${event.details}` : ''}`,
        href: '/staff/portal',
        dedupeKey: `calendar-event:${event.id}:${staff.id}`,
      })),
    });
    await db.recordStaffAuditLog({
      actorType: 'admin',
      actorName: 'Administrator',
      action: 'calendar_event.created',
      entityType: 'calendar_event',
      entityId: event.id,
      summary: `Created calendar event “${event.title}”.`,
      metadata: { teamId: event.team_id || '', startDate: String(event.start_date).slice(0, 10) },
    });
    return NextResponse.json({ ...event, emailErrors: delivery.emailErrors }, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff calendar event creation error:', error);
    return NextResponse.json({ error: 'Could not create the calendar event.' }, { status: 500 });
  }
}
