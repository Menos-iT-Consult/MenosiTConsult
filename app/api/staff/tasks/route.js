import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { requireStaffSession } = require('../../../../lib/staff-portal-auth');

export async function GET(request) {
  try {
    const result = await requireStaffSession(request, db);
    if (result.error) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(await db.listAssignedStaffTasks(result.staff.id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff task list error:', error);
    return NextResponse.json({ error: 'Could not load your tasks.' }, { status: 500 });
  }
}
