import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const mailer = require('../../../../../../backend/mailer');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { validateStaffTeam } = require('../../../../../../lib/staff-portal-tools');
const { createAndSendStaffNotifications } = require('../../../../../../lib/staff-notification-delivery');
const { getStaffSiteUrl } = require('../../../../../../lib/staff-site-url');
const { newId } = require('../../../../../../lib/manage-helpers');

export async function PUT(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    if (!(await db.listStaffTeams()).some((team) => team.id === id)) {
      return NextResponse.json({ error: 'Staff team not found.' }, { status: 404 });
    }
    const body = await request.json().catch(() => null);
    const validated = validateStaffTeam(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const previous = (await db.listStaffTeams()).find((item) => item.id === id);
    const team = await db.saveStaffTeam({ id, ...validated.team });
    if (!team) return NextResponse.json({ error: 'All team members must have active staff accounts.' }, { status: 400 });
    const eventId = newId('staff-team-change');
    const changes = [
      ...team.membershipChanges.added.map((member) => ({
        staffId: member.id,
        type: 'team_added',
        title: `Added to ${team.name}`,
        body: `You were added to the ${team.name} team. You can now access its shared tasks and updates.`,
        href: '/staff/portal',
        dedupeKey: `team-added:${eventId}:${member.id}`,
      })),
      ...team.membershipChanges.removed.map((member) => ({
        staffId: member.id,
        type: 'team_removed',
        title: `Removed from ${team.name}`,
        body: `Your membership in ${team.name} was removed. Shared team tasks and updates are no longer available to you.`,
        href: '/staff/portal',
        dedupeKey: `team-removed:${eventId}:${member.id}`,
      })),
    ];
    const delivery = await createAndSendStaffNotifications({
      db,
      mailer,
      portalUrl: new URL('/staff/portal', getStaffSiteUrl(request)).toString(),
      notifications: changes,
    });
    await db.recordStaffAuditLog({
      actorType: 'admin',
      actorName: 'Administrator',
      action: 'team.updated',
      entityType: 'team',
      entityId: id,
      summary: `Updated team “${team.name}”; membership added ${team.membershipChanges.added.length} and removed ${team.membershipChanges.removed.length}.`,
      metadata: {
        previousName: previous?.name || '',
        added: team.membershipChanges.added.map((member) => member.id),
        removed: team.membershipChanges.removed.map((member) => member.id),
      },
    });
    return NextResponse.json({ ...team, emailErrors: delivery.emailErrors });
  } catch (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'A team already uses this name.' }, { status: 409 });
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff team update error:', error);
    return NextResponse.json({ error: 'Could not update the staff team.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    const deleted = await db.deleteStaffTeam(id);
    if (!deleted) return NextResponse.json({ error: 'Staff team not found.' }, { status: 404 });
    await db.recordStaffAuditLog({
      actorType: 'admin',
      actorName: 'Administrator',
      action: 'team.deleted',
      entityType: 'team',
      entityId: id,
      summary: 'Deleted a staff team.',
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error.code === '23503') {
      return NextResponse.json({ error: 'Remove or reassign this team’s tasks before deleting it.' }, { status: 409 });
    }
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff team deletion error:', error);
    return NextResponse.json({ error: 'Could not delete the staff team.' }, { status: 500 });
  }
}
