import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const mailer = require('../../../../../backend/mailer');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { validateStaffTeam } = require('../../../../../lib/staff-portal-tools');
const { createAndSendStaffNotifications } = require('../../../../../lib/staff-notification-delivery');
const { getStaffSiteUrl } = require('../../../../../lib/staff-site-url');
const { newId } = require('../../../../../lib/manage-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    return NextResponse.json(await db.listStaffTeams());
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff teams list error:', error);
    return NextResponse.json({ error: 'Could not load staff teams.' }, { status: 500 });
  }
}

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    const validated = validateStaffTeam(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const team = await db.saveStaffTeam({ id: newId('staff-team'), ...validated.team });
    if (!team) return NextResponse.json({ error: 'All team members must have active staff accounts.' }, { status: 400 });
    const eventId = newId('staff-team-change');
    const changes = [
      ...team.membershipChanges.added.map((member) => ({
        member,
        type: 'team_added',
        title: `Added to ${team.name}`,
        body: `You were added to the ${team.name} team. You can now access its shared tasks and updates.`,
        dedupeKey: `team-added:${eventId}:${member.id}`,
      })),
      ...team.membershipChanges.removed.map((member) => ({
        member,
        type: 'team_removed',
        title: `Removed from ${team.name}`,
        body: `Your membership in ${team.name} was removed. Shared team tasks and updates are no longer available to you.`,
        dedupeKey: `team-removed:${eventId}:${member.id}`,
      })),
    ];
    const delivery = await createAndSendStaffNotifications({
      db,
      mailer,
      portalUrl: new URL('/staff/portal', getStaffSiteUrl(request)).toString(),
      notifications: changes.map(({ member, ...notification }) => ({ ...notification, staffId: member.id, href: '/staff/portal' })),
    });
    await db.recordStaffAuditLog({
      actorType: 'admin',
      actorName: 'Administrator',
      action: 'team.created',
      entityType: 'team',
      entityId: team.id,
      summary: `Created team “${team.name}” with ${team.membershipChanges.added.length} members.`,
      metadata: { added: team.membershipChanges.added.map((member) => member.id) },
    });
    return NextResponse.json({ ...team, emailErrors: delivery.emailErrors }, { status: 201 });
  } catch (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'A team already uses this name.' }, { status: 409 });
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff team creation error:', error);
    return NextResponse.json({ error: 'Could not create the staff team.' }, { status: 500 });
  }
}
