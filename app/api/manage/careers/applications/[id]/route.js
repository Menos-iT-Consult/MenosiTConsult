import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { isCareerApplicationStatus } = require('../../../../../../lib/careers');
const mailer = require('../../../../../../backend/mailer');

export async function PATCH(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    if (!isCareerApplicationStatus(body?.status)) {
      return NextResponse.json({ error: 'Choose a valid application status.' }, { status: 400 });
    }
    const { id } = await params;
    if (!await db.setCareerApplicationStatus(id, body.status)) {
      return NextResponse.json({ error: 'Career application not found.' }, { status: 404 });
    }
    const application = await db.getCareerApplicationContact(id);
    if (application && application.email) {
      await mailer.sendBrandedBroadcastEmail({
        to: application.email,
        name: application.name,
        subject: `Application update: ${body.status}`,
        message: `Your career application status has been updated to ${body.status}. We appreciate your interest in Menos iT Consult.`,
        portalUrl: 'https://menositconsult.com/careers',
      });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin career application status error:', error);
    return NextResponse.json({ error: 'Could not update the application status.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    if (!await db.deleteCareerApplication(id)) {
      return NextResponse.json({ error: 'Career application not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin career application deletion error:', error);
    return NextResponse.json({ error: 'Could not delete the career application.' }, { status: 500 });
  }
}
