import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');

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
    return NextResponse.json(announcement);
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
    return NextResponse.json({ success: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff announcement delete error:', error);
    return NextResponse.json({ error: 'Could not delete the staff announcement.' }, { status: 500 });
  }
}
