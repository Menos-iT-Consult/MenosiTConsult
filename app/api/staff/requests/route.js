import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { requireStaffSession } = require('../../../../lib/staff-portal-auth');
const { validateStaffRequest } = require('../../../../lib/staff-portal-tools');
const { newId } = require('../../../../lib/manage-helpers');

export async function GET(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    return NextResponse.json(await db.listStaffRequests(session.staff.id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff requests load error:', error);
    return NextResponse.json({ error: 'Could not load your requests.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const input = await request.json().catch(() => null);
    const validated = validateStaffRequest(input);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const item = await db.createStaffRequest({
      id: newId('staff-request'),
      staffId: session.staff.id,
      ...validated.request,
    });
    await db.recordStaffAuditLog({
      actorType: 'staff',
      actorId: session.staff.id,
      actorName: session.staff.name,
      action: 'request.submitted',
      entityType: 'staff_request',
      entityId: item.id,
      summary: `${session.staff.name} submitted a ${item.requestType} request.`,
    });
    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff request creation error:', error);
    return NextResponse.json({ error: 'Could not submit your request.' }, { status: 500 });
  }
}
