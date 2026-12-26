import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');

export async function PATCH(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    if (!['active', 'disabled'].includes(body?.status)) {
      return NextResponse.json({ error: 'Status must be active or disabled.' }, { status: 400 });
    }
    const { id } = await params;
    const account = await db.setStaffPortalAccountStatus(id, body.status);
    if (!account) return NextResponse.json({ error: 'Staff account not found or cannot be updated.' }, { status: 404 });
    await db.recordStaffAuditLog({
      actorType: 'admin',
      actorName: 'Administrator',
      action: body.status === 'disabled' ? 'staff.disabled' : 'staff.enabled',
      entityType: 'staff_account',
      entityId: id,
      summary: `${body.status === 'disabled' ? 'Disabled' : 'Enabled'} the staff account for ${account.name}.`,
    });
    return NextResponse.json(account);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff portal account status update error:', error);
    return NextResponse.json({ error: 'Could not update the staff account.' }, { status: 500 });
  }
}
