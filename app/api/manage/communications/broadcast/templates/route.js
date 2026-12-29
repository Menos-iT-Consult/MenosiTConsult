import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { newId } = require('../../../../../../lib/manage-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  return NextResponse.json(await db.listBroadcastTemplates());
}

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const name = String(body.name || '').trim();
  const subject = String(body.subject || '').trim();
  const message = String(body.message || '').trim();
  if (!name || !subject || !message) return NextResponse.json({ error: 'Name, subject, and message are required.' }, { status: 400 });
  return NextResponse.json(await db.saveBroadcastTemplate({ id: newId('broadcast-template'), name, subject, message }), { status: 201 });
}
