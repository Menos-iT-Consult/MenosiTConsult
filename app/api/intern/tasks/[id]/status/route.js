import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { requireInternSession } = require('../../../../../../lib/intern-portal-auth');

export async function PATCH(request, { params }) {
  try {
    const session = await requireInternSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const body = await request.json().catch(() => ({}));
    if (!['pending', 'in_progress', 'completed'].includes(body.status)) {
      return NextResponse.json({ error: 'Choose a valid task status.' }, { status: 400 });
    }
    const { id } = await params;
    const task = await db.updateInternTaskStatus(session.intern.id, id, body.status);
    if (!task) return NextResponse.json({ error: 'Task not found.' }, { status: 404 });
    return NextResponse.json(task);
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Intern task update error:', error);
    return NextResponse.json({ error: 'Could not update the task.' }, { status: 500 });
  }
}
