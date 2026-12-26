import { NextResponse } from 'next/server';

const bcrypt = require('bcryptjs');
const db = require('../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { requireStaffSession } = require('../../../../../lib/staff-portal-auth');

export async function POST(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const body = await request.json().catch(() => ({}));
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');
    if (newPassword.length < 8 || newPassword.length > 200) {
      return NextResponse.json({ error: 'New password must be between 8 and 200 characters.' }, { status: 400 });
    }
    const passwordHash = await db.getStaffPortalPasswordHash(session.staff.id);
    if (!passwordHash || !(await bcrypt.compare(currentPassword, passwordHash))) {
      return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
    }
    if (await bcrypt.compare(newPassword, passwordHash)) {
      return NextResponse.json({ error: 'Choose a new password different from your current password.' }, { status: 400 });
    }
    if (!await db.updateStaffPortalPassword(session.staff.id, bcrypt.hashSync(newPassword, 12))) {
      return NextResponse.json({ error: 'Staff account is unavailable.' }, { status: 404 });
    }
    await db.recordStaffAuditLog({
      actorType: 'staff',
      actorId: session.staff.id,
      actorName: session.staff.name,
      action: 'password.changed',
      entityType: 'staff_account',
      entityId: session.staff.id,
      summary: `${session.staff.name} changed their portal password.`,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff password change error:', error);
    return NextResponse.json({ error: 'Could not change your password.' }, { status: 500 });
  }
}
