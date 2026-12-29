import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { requireAuth } = require('../../../../lib/require-auth');
const { newId } = require('../../../../lib/manage-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  return NextResponse.json(await db.listAutomationRules());
}

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const name = String(body.name || '').trim();
  const triggerType = String(body.triggerType || '');
  const actionType = String(body.actionType || '');
  if (!name || !triggerType || !actionType) return NextResponse.json({ error: 'Name, trigger, and action are required.' }, { status: 400 });
  return NextResponse.json(await db.saveAutomationRule({
    id: newId('automation-rule'), name, triggerType, actionType,
    configuration: body.configuration || {}, active: body.active !== false,
  }), { status: 201 });
}
