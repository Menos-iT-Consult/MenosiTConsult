import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { requireAuth } = require('../../../../../lib/require-auth');
const { newId } = require('../../../../../lib/manage-helpers');

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const sendAt = String(body.sendAt || '');
  if (!body.title || !body.body || Number.isNaN(new Date(sendAt).getTime())) {
    return NextResponse.json({ error: 'Enter an announcement and valid send date.' }, { status: 400 });
  }
  return NextResponse.json(await db.scheduleAnnouncement({
    id: newId('scheduled-announcement'), audience: String(body.audience || 'all'),
    title: String(body.title).trim(), body: String(body.body).trim(), sendAt,
  }), { status: 201 });
}
