import { NextResponse } from 'next/server';

const db = require('../../../../../../../backend/db');
const { requireAuth } = require('../../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../../lib/api-helpers');
const { validateStaffComment } = require('../../../../../../../lib/staff-portal-tools');
const { newId } = require('../../../../../../../lib/manage-helpers');

export async function GET(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    return NextResponse.json(await db.listStaffTaskComments(id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin task comments load error:', error);
    return NextResponse.json({ error: 'Could not load task comments.' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    const validated = validateStaffComment(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const { id: taskId } = await params;
    const comment = await db.addAdminStaffTaskComment({
      id: newId('staff-comment'),
      taskId,
      authorName: 'Administrator',
      body: validated.body,
    });
    if (!comment) return NextResponse.json({ error: 'Task not found.' }, { status: 404 });
    return NextResponse.json(comment, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin task comment creation error:', error);
    return NextResponse.json({ error: 'Could not add the comment.' }, { status: 500 });
  }
}
