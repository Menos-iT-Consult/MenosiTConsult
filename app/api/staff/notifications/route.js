import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { requireStaffSession } = require('../../../../lib/staff-portal-auth');

export async function GET(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const result = await db.listStaffNotifications(session.staff.id);
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff notifications load error:', error);
    return NextResponse.json({ error: 'Could not load notifications.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const body = await request.json().catch(() => null);
    const notificationId = typeof body?.notificationId === 'string' ? body.notificationId.trim() : '';
    if (notificationId.length > 100 || (!notificationId && body?.markAll !== true)) {
      return NextResponse.json({ error: 'Choose a notification or mark all as read.' }, { status: 400 });
    }
    const updated = await db.markStaffNotificationRead(session.staff.id, notificationId);
    if (notificationId && !updated) return NextResponse.json({ error: 'Notification not found.' }, { status: 404 });
    return NextResponse.json({ updated });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff notification update error:', error);
    return NextResponse.json({ error: 'Could not update notifications.' }, { status: 500 });
  }
}
