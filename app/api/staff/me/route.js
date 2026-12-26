import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { requireStaffSession } = require('../../../../lib/staff-portal-auth');

export async function GET(request) {
  try {
    const result = await requireStaffSession(request, db);
    if (result.error) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({
      staff: { id: result.staff.id, name: result.staff.name, email: result.staff.email },
    });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff portal session check error:', error);
    return NextResponse.json({ error: 'Could not verify your staff session.' }, { status: 500 });
  }
}
