import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { validateStaffComment } = require('../../../../../../lib/staff-portal-tools');
const { requireStaffSession } = require('../../../../../../lib/staff-portal-auth');
const { newId } = require('../../../../../../lib/manage-helpers');

export async function GET(request, { params }) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const { id } = await params;
    if (!await db.canStaffAccessTask(session.staff.id, id)) return NextResponse.json({ error: 'Task not found.' }, { status: 404 });
    return NextResponse.json(await db.listStaffTaskComments(id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff task comments load error:', error);
    return NextResponse.json({ error: 'Could not load task comments.' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const body = await request.json().catch(() => null);
    const validated = validateStaffComment(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const { id: taskId } = await params;
    const comment = await db.addStaffTaskComment({
      id: newId('staff-comment'),
      taskId,
      staffId: session.staff.id,
      authorName: session.staff.name,
      body: validated.body,
    });
    if (!comment) return NextResponse.json({ error: 'Task not found.' }, { status: 404 });
    return NextResponse.json(comment, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff task comment creation error:', error);
    return NextResponse.json({ error: 'Could not add your comment.' }, { status: 500 });
  }
}
