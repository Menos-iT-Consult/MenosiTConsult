import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { validateStaffProfile } = require('../../../../lib/staff-portal-tools');
const { requireStaffSession } = require('../../../../lib/staff-portal-auth');

export async function GET(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const profile = await db.getStaffPortalProfile(session.staff.id);
    if (!profile) return NextResponse.json({ error: 'Staff profile not found.' }, { status: 404 });
    return NextResponse.json(profile);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff profile load error:', error);
    return NextResponse.json({ error: 'Could not load your profile.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const body = await request.json().catch(() => null);
    const validated = validateStaffProfile(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const profile = await db.updateStaffPortalProfile(session.staff.id, validated.profile);
    if (!profile) return NextResponse.json({ error: 'Staff profile is unavailable.' }, { status: 404 });
    await db.recordStaffAuditLog({
      actorType: 'staff',
      actorId: session.staff.id,
      actorName: session.staff.name,
      action: 'profile.updated',
      entityType: 'staff_account',
      entityId: session.staff.id,
      summary: `${session.staff.name} updated their profile.`,
      metadata: { nameChanged: session.staff.name !== profile.name },
    });
    return NextResponse.json(profile);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff profile update error:', error);
    return NextResponse.json({ error: 'Could not update your profile.' }, { status: 500 });
  }
}
