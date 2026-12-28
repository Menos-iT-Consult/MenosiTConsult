import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');

export async function PATCH(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    if (!['staff', 'team_lead'].includes(body?.role)) return NextResponse.json({ error: 'Choose staff or team lead.' }, { status: 400 });
    const { id } = await params;
    const account = await db.setStaffPortalAccountRole(id, body.role);
    if (!account) return NextResponse.json({ error: 'Staff account not found.' }, { status: 404 });
    await db.recordStaffAuditLog({
      actorType: 'admin', actorName: 'Administrator',
      action: 'staff.role_changed', entityType: 'staff_account', entityId: id,
      summary: `Changed ${account.name}’s portal role to ${account.role.replace('_', ' ')}.`,
    });
    return NextResponse.json(account);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff role update error:', error);
    return NextResponse.json({ error: 'Could not update the staff role.' }, { status: 500 });
  }
}
