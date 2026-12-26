import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { validateStaffLeaveRequest } = require('../../../../lib/staff-portal-tools');
const { requireStaffSession } = require('../../../../lib/staff-portal-auth');
const { newId } = require('../../../../lib/manage-helpers');

export async function GET(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    return NextResponse.json(await db.listStaffLeaveRequests(session.staff.id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff leave request list error:', error);
    return NextResponse.json({ error: 'Could not load your leave requests.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const body = await request.json().catch(() => null);
    const validated = validateStaffLeaveRequest(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const leave = await db.createStaffLeaveRequest({
      id: newId('staff-leave'),
      staffId: session.staff.id,
      ...validated.leave,
    });
    if (!leave) return NextResponse.json({ error: 'This date range overlaps another pending or approved leave request.' }, { status: 409 });
    await db.recordStaffAuditLog({
      actorType: 'staff',
      actorId: session.staff.id,
      actorName: session.staff.name,
      action: 'leave.requested',
      entityType: 'leave_request',
      entityId: leave.id,
      summary: `${session.staff.name} requested leave from ${leave.startDate} to ${leave.endDate}.`,
    });
    return NextResponse.json(leave, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff leave request creation error:', error);
    return NextResponse.json({ error: 'Could not submit your leave request.' }, { status: 500 });
  }
}
