import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const mailer = require('../../../../backend/mailer');
const { requireAuth } = require('../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { createStaffInvitationToken, validateStaffAccount } = require('../../../../lib/staff-portal');
const { getStaffSiteUrl } = require('../../../../lib/staff-site-url');
const { newId } = require('../../../../lib/manage-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const [accounts, tasks, teams, overview, workload] = await Promise.all([
      db.listStaffPortalAccounts(),
      db.listStaffTasks(),
      db.listStaffTeams(),
      db.getStaffPortalOverview(),
      db.listStaffWorkload(),
    ]);
    return NextResponse.json({ accounts, tasks, teams, overview, workload });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff portal admin load error:', error);
    return NextResponse.json({ error: 'Could not load staff portal data.' }, { status: 500 });
  }
}

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    const validated = validateStaffAccount(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });

    const invitation = createStaffInvitationToken();
    let account;
    try {
      account = await db.createStaffPortalInvitation({
        id: newId('staff'),
        ...validated.account,
        tokenHash: invitation.tokenHash,
        expiresAt: invitation.expiresAt,
      });
    } catch (error) {
      if (error.code === '23505') {
        return NextResponse.json({ error: 'A staff account already exists for this email.' }, { status: 409 });
      }
      throw error;
    }

    const setupUrl = new URL(`/staff/setup?token=${encodeURIComponent(invitation.token)}`, getStaffSiteUrl(request)).toString();
    const email = await mailer.sendStaffPortalInvitationEmail({
      to: account.email,
      name: account.name,
      setupUrl,
    });
    await db.recordStaffAuditLog({
      actorType: 'admin',
      actorName: 'Administrator',
      action: 'staff.invited',
      entityType: 'staff_account',
      entityId: account.id,
      summary: `Invited ${account.name} to the staff portal.`,
      metadata: { emailSent: email.ok },
    });
    return NextResponse.json({ account, emailSent: email.ok, emailError: email.error }, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff portal invitation creation error:', error);
    return NextResponse.json({ error: 'Could not create the staff invitation.' }, { status: 500 });
  }
}
