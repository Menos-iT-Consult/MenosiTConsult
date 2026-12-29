import { NextResponse } from 'next/server';

const crypto = require('node:crypto');
const db = require('../../../../../backend/db');
const { requireAuth } = require('../../../../../lib/require-auth');

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const secret = crypto.randomBytes(20).toString('base64url').slice(0, 32).toUpperCase();
  await db.needPool().query(
    `INSERT INTO portal_two_factor (account_type,account_id,secret)
     VALUES ('admin','primary',$1)
     ON CONFLICT (account_type,account_id) DO UPDATE SET secret=EXCLUDED.secret,enabled=false`,
    [secret]
  );
  return NextResponse.json({ secret, configured: false });
}
