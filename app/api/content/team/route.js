import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { requireDbResponse, noDbErrorResponse } = require('../../../../lib/api-helpers');

export async function GET() {
  if (!db.pool) return requireDbResponse();
  try {
    const members = await db.getTeamMembers();
    return NextResponse.json(members.filter((member) => member.status === 'published'));
  } catch (err) {
    console.error('[content] team error:', err.message);
    const noDb = noDbErrorResponse(err);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Failed to load team members.' }, { status: 500 });
  }
}
