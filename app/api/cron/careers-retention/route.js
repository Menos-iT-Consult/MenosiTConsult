import { NextResponse } from 'next/server';
const crypto = require('node:crypto');
const db = require('../../../../backend/db');
const mailer = require('../../../../backend/mailer');
const { noDbErrorResponse, requireDbResponse } = require('../../../../lib/api-helpers');

function isAuthorized(request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get('authorization') || '';
  if (!secret) return null;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authorization);
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

export async function GET(request) {
  const authorized = isAuthorized(request);
  if (authorized === null) {
    return NextResponse.json({ error: 'CRON_SECRET is not configured.' }, { status: 503 });
  }
  if (!authorized) return NextResponse.json({ error: 'Not authorized.' }, { status: 401 });
  if (!db.pool) return requireDbResponse();

  try {
    const deletedApplications = await db.purgeExpiredCareerApplications();
    const now = new Date();
    const reminderStart = new Date(now.getTime() + 23 * 60 * 60 * 1000);
    const reminderEnd = new Date(now.getTime() + 25 * 60 * 60 * 1000);
    const reminders = await db.listApplicantInterviewReminders(reminderStart.toISOString(), reminderEnd.toISOString());
    let reminderEmailsSent = 0;
    let reminderEmailsFailed = 0;
    for (const interview of reminders) {
      const result = await mailer.sendApplicantInterviewReminderEmail({
        to: interview.email,
        name: interview.name,
        postingTitle: interview.postingTitle,
        scheduledAt: interview.scheduledAt,
        interviewer: interview.interviewer,
        location: interview.location,
        notes: interview.notes,
      });
      if (result.ok) {
        reminderEmailsSent += 1;
        await db.markApplicantInterviewReminderSent(interview.id);
      } else {
        reminderEmailsFailed += 1;
      }
    }
    return NextResponse.json(
      { deletedApplications, reminderEmailsSent, reminderEmailsFailed },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Career application retention cleanup error:', error);
    return NextResponse.json({ error: 'Could not clean up expired career applications.' }, { status: 500 });
  }
}
