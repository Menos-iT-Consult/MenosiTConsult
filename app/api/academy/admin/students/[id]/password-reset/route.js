import { NextResponse } from 'next/server';

const academy = require('../../../../../../../backend/academy-db');
const staffAuth = require('../../../../../../../lib/academy-staff');
const { noDbErrorResponse } = require('../../../../../../../lib/api-helpers');
const { sendStudentNotification } = require('../../../../../../../lib/academy-notifications');
const { getAcademySiteUrl } = require('../../../../../../../lib/academy-site-url');
const { buildDefaultPasswordResetNotification } = require('../../../../../../../lib/academy-password-reset');

export async function POST(request, { params }) {
  try {
    const gate = await staffAuth.requireAdministrator(request);
    if (gate.error) return NextResponse.json({ error: gate.error }, { status: gate.status });

    const { id } = await params;
    const student = await academy.resetStudentPasswordToDefault(id);
    if (!student) {
      return NextResponse.json({
        error: 'Only active students with an assigned Student ID can have their password reset.',
      }, { status: 409 });
    }

    const portalUrl = new URL('/student', getAcademySiteUrl(request)).toString();
    const notifications = await sendStudentNotification(
      student,
      buildDefaultPasswordResetNotification(student, portalUrl),
      {
        // Do not store the temporary password in the in-portal notification feed.
        portalLog: async () => {},
      }
    );

    return NextResponse.json({
      success: true,
      mustChangePassword: true,
      notifications: {
        email: { sent: notifications.email.sent },
        sms: { sent: notifications.sms.sent },
      },
    });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Academy student password reset error:', error);
    return NextResponse.json({ error: 'Could not reset the student password.' }, { status: 500 });
  }
}
