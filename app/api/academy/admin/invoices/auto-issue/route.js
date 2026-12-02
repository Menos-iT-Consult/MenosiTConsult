import { NextResponse } from 'next/server';

const academy = require('../../../../../../backend/academy-db');
const staffAuth = require('../../../../../../lib/academy-staff');
const { issueSessionTuitionInvoices } = require('../../../../../../lib/academy-invoice-billing');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');

export async function POST(request) {
  try {
    const gate = await staffAuth.requireAdministrator(request);
    if (gate.error) return NextResponse.json({ error: gate.error }, { status: gate.status });

    const body = await request.json().catch(() => null);
    const sessionId = typeof body?.sessionId === 'string' ? body.sessionId.trim() : '';
    if (!sessionId || sessionId.length > 200) {
      return NextResponse.json({ error: 'Choose a current Academy session.' }, { status: 400 });
    }

    const sessions = await academy.listSessions();
    const session = sessions.find((item) => item.id === sessionId);
    if (!session || session.is_current !== true) {
      return NextResponse.json({ error: 'Choose the current Academy session.' }, { status: 409 });
    }

    const result = await issueSessionTuitionInvoices(academy, session, gate.staff.id);
    return NextResponse.json({ sessionId, ...result });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Academy current-session invoice issuance error:', error);
    return NextResponse.json({ error: 'Could not issue current-session tuition invoices.' }, { status: 500 });
  }
}
