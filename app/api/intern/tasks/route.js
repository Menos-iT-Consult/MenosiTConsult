import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { requireInternSession } = require('../../../../lib/intern-portal-auth');

export async function GET(request) {
  try {
    const session = await requireInternSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    return NextResponse.json(await db.listInternTasks(session.intern.id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Intern task load error:', error);
    return NextResponse.json({ error: 'Could not load your tasks.' }, { status: 500 });
  }
}
