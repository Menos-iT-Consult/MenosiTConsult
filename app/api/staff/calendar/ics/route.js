import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { requireStaffSession } = require('../../../../../lib/staff-portal-auth');

function escapeCalendarText(value) {
  return String(value || '').replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

export async function GET(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const items = await db.listStaffCalendarItems(session.staff.id);
    const events = items.map((item) => [
      'BEGIN:VEVENT',
      `UID:${item.kind}-${item.id}@menositconsult.com`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,
      `DTSTART;VALUE=DATE:${String(item.startDate).replace(/-/g, '')}`,
      `DTEND;VALUE=DATE:${String(new Date(new Date(`${item.endDate}T00:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10)).replace(/-/g, '')}`,
      `SUMMARY:${escapeCalendarText(item.title)}`,
      `DESCRIPTION:${escapeCalendarText(item.details)}`,
      'END:VEVENT',
    ].join('\r\n'));
    const calendar = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Menos iT Consult//Staff Portal//EN', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR'].join('\r\n');
    return new NextResponse(calendar, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'attachment; filename="menosit-staff-calendar.ics"',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff calendar export error:', error);
    return NextResponse.json({ error: 'Could not export the calendar.' }, { status: 500 });
  }
}
