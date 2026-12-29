import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const mailer = require('../../../../backend/mailer');
const { requireAuth } = require('../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { createStaffInvitationToken } = require('../../../../lib/staff-portal');
const { getRecruiterSiteUrl } = require('../../../../lib/recruiter-site-url');
const { newId } = require('../../../../lib/manage-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    return NextResponse.json(await db.listRecruiterAccounts());
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not load recruiters.' }, { status: 500 });
  }
}

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => ({}));
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Enter a valid name and email address.' }, { status: 400 });
    }
    const invitation = createStaffInvitationToken();
    let account;
    try {
      account = await db.createRecruiterInvitation({
        id: newId('recruiter'), name, email,
        tokenHash: invitation.tokenHash, expiresAt: invitation.expiresAt,
      });
    } catch (error) {
      if (error.code === '23505') return NextResponse.json({ error: 'A recruiter account already exists for this email.' }, { status: 409 });
      throw error;
    }
    const setupUrl = new URL(`/recruiter/setup?token=${encodeURIComponent(invitation.token)}`, getRecruiterSiteUrl(request)).toString();
    const emailResult = await mailer.sendRecruiterPortalInvitationEmail({ to: account.email, name: account.name, setupUrl });
    return NextResponse.json({ account, emailSent: emailResult.ok, emailError: emailResult.error }, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not create the recruiter invitation.' }, { status: 500 });
  }
}
