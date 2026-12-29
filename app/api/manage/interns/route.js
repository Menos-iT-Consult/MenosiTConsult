import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const mailer = require('../../../../backend/mailer');
const { requireAuth } = require('../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { createStaffInvitationToken } = require('../../../../lib/staff-portal');
const { getInternSiteUrl } = require('../../../../lib/intern-site-url');
const { newId } = require('../../../../lib/manage-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    return NextResponse.json(await db.listInternAccounts());
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Intern account load error:', error);
    return NextResponse.json({ error: 'Could not load intern accounts.' }, { status: 500 });
  }
}

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => ({}));
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const department = String(body.department || '').trim();
    if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Enter a valid name and email address.' }, { status: 400 });
    }
    const invitation = createStaffInvitationToken();
    let account;
    try {
      account = await db.createInternInvitation({
        id: newId('intern'), name, email, department,
        tokenHash: invitation.tokenHash, expiresAt: invitation.expiresAt,
      });
    } catch (error) {
      if (error.code === '23505') return NextResponse.json({ error: 'An intern account already exists for this email.' }, { status: 409 });
      throw error;
    }
    const setupUrl = new URL(`/intern/setup?token=${encodeURIComponent(invitation.token)}`, getInternSiteUrl(request)).toString();
    const emailResult = await mailer.sendInternPortalInvitationEmail({ to: account.email, name: account.name, setupUrl });
    return NextResponse.json({ account, emailSent: emailResult.ok, emailError: emailResult.error }, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Intern invitation creation error:', error);
    return NextResponse.json({ error: 'Could not create the intern invitation.' }, { status: 500 });
  }
}
