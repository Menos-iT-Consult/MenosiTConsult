import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { newId } = require('../../../../../../lib/manage-helpers');

export async function POST(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => ({}));
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    if (!title || title.length > 160 || !description || description.length > 4000) {
      return NextResponse.json({ error: 'Enter a task title and instructions.' }, { status: 400 });
    }
    const { id } = await params;
    const account = await db.getInternAccount(id);
    if (!account) return NextResponse.json({ error: 'Intern account not found.' }, { status: 404 });
    const task = await db.createInternTask({
      id: newId('intern-task'), internId: id, title, description,
      dueDate: String(body.dueDate || '').trim(),
    });
    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Intern task creation error:', error);
    return NextResponse.json({ error: 'Could not assign the task.' }, { status: 500 });
  }
}
