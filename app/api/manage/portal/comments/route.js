import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { requireAuth } = require('../../../../../lib/require-auth');
const { newId } = require('../../../../../lib/manage-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const { searchParams } = new URL(request.url);
  return NextResponse.json(await db.listPortalComments(searchParams.get('entityType') || '', searchParams.get('entityId') || ''));
}

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const entityType = String(body.entityType || '').trim();
  const entityId = String(body.entityId || '').trim();
  const bodyText = String(body.body || '').trim();
  if (!entityType || !entityId || !bodyText) return NextResponse.json({ error: 'Choose a record and enter a comment.' }, { status: 400 });
  const comment = await db.addPortalComment({
    id: newId('portal-comment'), entityType, entityId, author: 'Administrator', body: bodyText,
  });
  await db.recordPortalActivity({
    id: newId('portal-activity'), actor: 'Administrator', action: 'comment.created',
    entityType, entityId, summary: 'Administrator added a comment.',
  });
  return NextResponse.json(comment, { status: 201 });
}
