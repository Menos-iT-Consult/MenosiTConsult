import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { newId } = require('../../../../../lib/manage-helpers');

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => ({}));
    const title = String(body.title || '').trim();
    const bodyText = String(body.body || '').trim();
    if (!title || title.length > 160 || !bodyText || bodyText.length > 5000) {
      return NextResponse.json({ error: 'Enter a title and announcement.' }, { status: 400 });
    }
    const { rows } = await db.needPool().query(
      'INSERT INTO intern_announcements (id, title, body) VALUES ($1, $2, $3) RETURNING *',
      [newId('intern-announcement'), title, bodyText]
    );
    return NextResponse.json({ id: rows[0].id, title: rows[0].title, body: rows[0].body }, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Intern announcement creation error:', error);
    return NextResponse.json({ error: 'Could not publish the announcement.' }, { status: 500 });
  }
}
