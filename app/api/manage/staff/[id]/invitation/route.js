import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const mailer = require('../../../../../../backend/mailer');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { createStaffInvitationToken } = require('../../../../../../lib/staff-portal');
const { getStaffSiteUrl } = require('../../../../../../lib/staff-site-url');

export async function POST(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    const invitation = createStaffInvitationToken();
    const account = await db.rotateStaffPortalInvitation(id, invitation.tokenHash, invitation.expiresAt);
    if (!account) return NextResponse.json({ error: 'Pending invitation not found.' }, { status: 404 });

    const setupUrl = new URL(`/staff/setup?token=${encodeURIComponent(invitation.token)}`, getStaffSiteUrl(request)).toString();
    const email = await mailer.sendStaffPortalInvitationEmail({
      to: account.email,
      name: account.name,
      setupUrl,
    });
    return NextResponse.json({ account, emailSent: email.ok, emailError: email.error });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff portal invitation resend error:', error);
    return NextResponse.json({ error: 'Could not resend the staff invitation.' }, { status: 500 });
  }
}
