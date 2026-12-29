import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { requireAuth } = require('../../../../../lib/require-auth');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  return NextResponse.json(await db.listPortalRoles());
}

export async function PUT(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const roleName = String(body.roleName || '').trim();
  const permissions = Array.isArray(body.permissions) ? body.permissions : [];
  if (!roleName || roleName.length > 80) return NextResponse.json({ error: 'Enter a valid role name.' }, { status: 400 });
  return NextResponse.json(await db.savePortalPermissions(roleName, permissions));
}
