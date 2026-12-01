import { NextResponse } from 'next/server';

const academy = require('../../../../../backend/academy-db');
const staffAuth = require('../../../../../lib/academy-staff');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');

const CONTACT_STATUSES = ['open', 'in_progress', 'resolved'];

export async function GET(request) {
  try {
    const gate = await staffAuth.requireAdministrator(request);
    if (gate.error) return NextResponse.json({ error: gate.error }, { status: gate.status });

    const status = new URL(request.url).searchParams.get('status') || '';
    if (status && !CONTACT_STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Invalid contact message status filter.' }, { status: 400 });
    }
    return NextResponse.json({ messages: await academy.listAcademyContactMessages(status) });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Academy admin contact messages error:', error);
    return NextResponse.json({ error: 'Could not load Academy contact messages.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const gate = await staffAuth.requireAdministrator(request);
    if (gate.error) return NextResponse.json({ error: gate.error }, { status: gate.status });

    const body = await request.json().catch(() => null);
    if (
      typeof body?.id !== 'string' || !body.id.trim() || body.id.length > 200 ||
      !CONTACT_STATUSES.includes(body.status)
    ) {
      return NextResponse.json({ error: 'Provide a valid contact message and status.' }, { status: 400 });
    }
    const message = await academy.updateAcademyContactMessageStatus(body.id.trim(), body.status);
    if (!message) return NextResponse.json({ error: 'Contact message not found.' }, { status: 404 });
    return NextResponse.json({ message });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Academy admin contact message update error:', error);
    return NextResponse.json({ error: 'Could not update the contact message.' }, { status: 500 });
  }
}
