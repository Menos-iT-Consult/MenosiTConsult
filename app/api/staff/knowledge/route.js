import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { requireStaffSession } = require('../../../../lib/staff-portal-auth');

export async function GET(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    return NextResponse.json(await db.listStaffKnowledgeArticles(), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff knowledge base load error:', error);
    return NextResponse.json({ error: 'Could not load the knowledge base.' }, { status: 500 });
  }
}
