import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    return NextResponse.json({
      suggestions: await db.listStaffFeedback('suggestion'),
      kudos: await db.listStaffFeedback('kudos'),
    });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin staff feedback load error:', error);
    return NextResponse.json({ error: 'Could not load staff feedback.' }, { status: 500 });
  }
}
