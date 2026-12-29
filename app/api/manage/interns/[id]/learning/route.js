import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { newId } = require('../../../../../../lib/manage-helpers');

export async function GET(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    return NextResponse.json(await db.listInternLearningPlans(id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not load learning plans.' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => ({}));
    const { id } = await params;
    const title = String(body.title || '').trim();
    if (!title || title.length > 160) return NextResponse.json({ error: 'Enter a learning plan title.' }, { status: 400 });
    const plan = await db.createInternLearningPlan({
      id: newId('intern-plan'), internId: id,
      supervisorId: String(body.supervisorId || ''),
      title,
      objectives: String(body.objectives || '').trim(),
      startDate: String(body.startDate || ''),
      endDate: String(body.endDate || ''),
    });
    if (!plan) return NextResponse.json({ error: 'Could not create the learning plan.' }, { status: 400 });
    return NextResponse.json(plan, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not create the learning plan.' }, { status: 500 });
  }
}
