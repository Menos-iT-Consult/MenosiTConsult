import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const mailer = require('../../../../../backend/mailer');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');

const AUDIENCES = new Set(['all', 'staff', 'interns', 'applicants', 'recruiters']);

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => ({}));
    const audience = String(body.audience || '');
    const subject = String(body.subject || '').trim();
    const message = String(body.message || '').trim();
    if (!AUDIENCES.has(audience)) return NextResponse.json({ error: 'Choose a valid audience.' }, { status: 400 });
    if (!subject || subject.length > 200) return NextResponse.json({ error: 'Enter a subject of 1 to 200 characters.' }, { status: 400 });
    if (!message || message.length > 10000) return NextResponse.json({ error: 'Enter a message of 1 to 10,000 characters.' }, { status: 400 });

    const [staff, interns, applicants, recruiters] = await Promise.all([
      audience === 'all' || audience === 'staff' ? db.listStaffPortalAccounts() : [],
      audience === 'all' || audience === 'interns' ? db.listInternAccounts() : [],
      audience === 'all' || audience === 'applicants' ? db.listCareerApplications() : [],
      audience === 'all' || audience === 'recruiters'
        ? db.listRecruiterAccounts().then((items) => items.filter((item) => item.status === 'active'))
        : [],
    ]);
    const recipients = new Map();
    for (const person of [
      ...staff.map((item) => ({ ...item, recipientType: 'staff' })),
      ...interns.map((item) => ({ ...item, recipientType: 'intern' })),
      ...applicants.map((item) => ({ ...item, recipientType: 'applicant' })),
      ...recruiters.map((item) => ({ ...item, recipientType: 'recruiter' })),
    ]) {
      const email = String(person.email || '').trim().toLowerCase();
      if (email && !recipients.has(email)) recipients.set(email, {
        email,
        name: person.name || 'there',
        portalUrl: person.recipientType === 'applicant'
          ? 'https://menositconsult.com/careers'
          : person.recipientType === 'intern'
            ? 'https://intern.menositconsult.com/intern/portal'
            : person.recipientType === 'recruiter'
              ? 'https://recruiter.menositconsult.com/recruiter/portal'
              : 'https://staff.menositconsult.com/staff/portal',
      });
    }
    let sent = 0;
    let failed = 0;
    const errors = [];
    const recipientList = [...recipients.values()];
    const scheduledAt = String(body.scheduledAt || '').trim();
    for (let index = 0; index < recipientList.length; index += 5) {
      const batch = recipientList.slice(index, index + 5);
      const results = await Promise.all(batch.map((recipient) =>
        mailer.sendBrandedBroadcastEmail({
          to: recipient.email,
          name: recipient.name,
          subject,
          message,
          portalUrl: recipient.portalUrl,
        }).then((result) => ({ recipient, result }))
      ));
      for (const { recipient, result } of results) {
        if (result.ok) sent += 1;
        else {
          failed += 1;
          if (errors.length < 10) errors.push({ email: recipient.email, error: result.error });
        }
      }
    }
    await db.recordBroadcast({
      id: `broadcast-${require('node:crypto').randomUUID()}`,
      audience, subject, message, scheduledAt,
      recipientCount: recipients.size, sentCount: sent, failedCount: failed,
    });
    return NextResponse.json({ audience, recipients: recipients.size, sent, failed, errors });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Broadcast email error:', error);
    return NextResponse.json({ error: 'Could not send the broadcast.' }, { status: 500 });
  }
}
