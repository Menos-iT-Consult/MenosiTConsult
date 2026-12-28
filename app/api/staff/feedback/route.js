import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { requireStaffSession } = require('../../../../lib/staff-portal-auth');
const { validateStaffFeedback } = require('../../../../lib/staff-portal-tools');
const { newId } = require('../../../../lib/manage-helpers');

export async function GET(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    return NextResponse.json({
      kudos: await db.listStaffFeedback('kudos'),
      directory: await db.listStaffDirectory(),
    });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff feedback load error:', error);
    return NextResponse.json({ error: 'Could not load staff feedback.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await requireStaffSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const body = await request.json().catch(() => null);
    const feedbackType = String(body?.feedbackType || '');
    const validated = validateStaffFeedback(body, feedbackType);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    if (feedbackType === 'kudos') {
      const directory = await db.listStaffDirectory();
      if (!directory.some((person) => person.id === validated.feedback.recipientId)) {
        return NextResponse.json({ error: 'Choose an active staff member.' }, { status: 400 });
      }
    }
    const item = await db.createStaffFeedback({
      id: newId('staff-feedback'),
      staffId: session.staff.id,
      feedbackType,
      ...validated.feedback,
    });
    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff feedback submission error:', error);
    return NextResponse.json({ error: 'Could not send your feedback.' }, { status: 500 });
  }
}
