import { NextResponse } from 'next/server';

const academy = require('../../../../../backend/academy-db');
const staffAuth = require('../../../../../lib/academy-staff');
const {
  sendStudentNotifications,
  summarizeStudentNotifications,
} = require('../../../../../lib/academy-notifications');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');

const CHANNELS = new Set(['newsletter', 'sms']);

async function getAudience(channel, sessionId) {
  if (channel === 'newsletter' && sessionId) {
    return { error: 'Newsletters are sent to all active Academy students.' };
  }

  const sessions = channel === 'sms' ? await academy.listSessions() : [];
  if (sessionId && !sessions.some((session) => session.id === sessionId)) {
    return { error: 'The selected session was not found.' };
  }
  const students = sessionId
    ? await academy.listStudentsForSession(sessionId)
    : await academy.listStudents({ status: 'active' });
  return { students, sessions };
}

function validChannel(channel) {
  return CHANNELS.has(channel);
}

export async function GET(request) {
  try {
    const gate = await staffAuth.requireAdministrator(request);
    if (gate.error) return NextResponse.json({ error: gate.error }, { status: gate.status });

    const search = new URL(request.url).searchParams;
    const channel = search.get('channel');
    const sessionId = search.get('sessionId') || '';
    if (!validChannel(channel)) {
      return NextResponse.json({ error: 'Choose a newsletter or SMS campaign.' }, { status: 400 });
    }

    const audience = await getAudience(channel, sessionId);
    if (audience.error) {
      return NextResponse.json({ error: audience.error }, { status: 400 });
    }
    return NextResponse.json({
      recipients: audience.students.length,
      sessions: audience.sessions,
    });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Academy campaign audience error:', error);
    return NextResponse.json({ error: 'Could not load campaign recipients.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const gate = await staffAuth.requireAdministrator(request);
    if (gate.error) return NextResponse.json({ error: gate.error }, { status: gate.status });

    const body = await request.json().catch(() => ({}));
    const channel = String(body.channel || '');
    const sessionId = String(body.sessionId || '').trim();
    const subject = String(body.subject || '').trim();
    const message = String(body.message || '').trim();

    if (!validChannel(channel)) {
      return NextResponse.json({ error: 'Choose a newsletter or SMS campaign.' }, { status: 400 });
    }
    if (body.confirmed !== true) {
      return NextResponse.json({ error: 'Confirm the recipient count before sending.' }, { status: 400 });
    }
    if (!message || (channel === 'newsletter' && (!subject || subject.length > 160))) {
      return NextResponse.json(
        { error: channel === 'newsletter'
          ? 'A newsletter subject and message are required; the subject must be 160 characters or fewer.'
          : 'An SMS message is required.' },
        { status: 400 }
      );
    }
    if (message.length > (channel === 'sms' ? 1500 : 10000)) {
      return NextResponse.json(
        { error: channel === 'sms'
          ? 'SMS messages must be 1,500 characters or fewer.'
          : 'Newsletter messages must be 10,000 characters or fewer.' },
        { status: 400 }
      );
    }

    const audience = await getAudience(channel, sessionId);
    if (audience.error) {
      return NextResponse.json({ error: audience.error }, { status: 400 });
    }
    if (!audience.students.length) {
      return NextResponse.json({ error: 'There are no active students in this audience.' }, { status: 400 });
    }

    const sessionName = audience.sessions.find((session) => session.id === sessionId)?.name;
    const deliveries = await sendStudentNotifications(audience.students, {
      type: channel === 'newsletter' ? 'academy_newsletter' : 'academy_sms_campaign',
      subject: channel === 'newsletter' ? subject : 'MITA Academy SMS campaign',
      message,
      emailMessage: message,
      smsMessage: message,
      channels: [channel === 'newsletter' ? 'email' : 'sms'],
      metadata: {
        audience: sessionName ? `session:${sessionId}` : 'all_active_students',
      },
    }, {
      portalLog: null,
    });
    const deliveryChannel = channel === 'newsletter' ? 'email' : 'sms';
    const failures = deliveries.flatMap((delivery, index) => {
      const result = delivery[deliveryChannel];
      if (result.sent) return [];
      const student = audience.students[index];
      const name = `${student.firstName || ''} ${student.lastName || ''}`.trim();
      return [{ student: name || student.studentId || 'Student', error: result.error }];
    });

    return NextResponse.json({
      channel,
      audience: sessionName || 'All active students',
      summary: summarizeStudentNotifications(deliveries),
      failures,
    });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Academy campaign send error:', error);
    return NextResponse.json({ error: 'Could not send the Academy campaign.' }, { status: 500 });
  }
}
