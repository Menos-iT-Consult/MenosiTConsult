import { NextResponse } from 'next/server';

const academy = require('../../../../../backend/academy-db');
const staffAuth = require('../../../../../lib/academy-staff');
const {
  sendStudentNotifications,
  summarizeStudentNotifications,
} = require('../../../../../lib/academy-notifications');
const { selectActiveStudents } = require('../../../../../lib/academy-campaign-audience');
const {
  findUnknownCampaignVariables,
  personalizeCampaignText,
} = require('../../../../../lib/academy-campaign-variables');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');

const CHANNELS = new Set(['newsletter', 'sms']);
const AUDIENCE_MODES = new Set(['all', 'selected', 'session']);

async function getAudience(channel, audienceMode, sessionId, selectedStudentIds) {
  if (!AUDIENCE_MODES.has(audienceMode)) {
    return { error: 'Choose all students, selected students, or a session.' };
  }
  if (audienceMode === 'session' && channel !== 'sms') {
    return { error: 'Newsletter audiences can be all active or selected students.' };
  }

  const sessions = channel === 'sms' ? await academy.listSessions() : [];
  if (audienceMode === 'session') {
    if (!sessionId || !sessions.some((session) => session.id === sessionId)) {
      return { error: 'The selected session was not found.' };
    }
    return {
      students: await academy.listStudentsForSession(sessionId),
      sessions,
    };
  }

  const activeStudents = await academy.listStudents({ status: 'active' });
  if (audienceMode === 'selected') {
    if (selectedStudentIds == null) {
      return { students: [], activeStudents, sessions };
    }
    const selection = selectActiveStudents(activeStudents, selectedStudentIds);
    if (selection.error) return selection;
    return { students: selection.students, activeStudents, sessions };
  }

  return { students: activeStudents, activeStudents, sessions };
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
    const audienceMode = search.get('audienceMode') || (sessionId ? 'session' : 'all');
    if (!validChannel(channel)) {
      return NextResponse.json({ error: 'Choose a newsletter or SMS campaign.' }, { status: 400 });
    }

    const audience = audienceMode === 'session' && !sessionId
      ? { students: [], sessions: channel === 'sms' ? await academy.listSessions() : [] }
      : await getAudience(channel, audienceMode, sessionId);
    if (audience.error) {
      return NextResponse.json({ error: audience.error }, { status: 400 });
    }
    return NextResponse.json({
      recipients: audience.students.length,
      sessions: audience.sessions,
      students: (audience.activeStudents || []).map((student) => ({
        id: student.id,
        studentId: student.studentId || '',
        name: [student.firstName, student.middleName, student.lastName].filter(Boolean).join(' '),
      })),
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
    const audienceMode = String(body.audienceMode || (sessionId ? 'session' : 'all'));
    const selectedStudentIds = body.selectedStudentIds;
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
    const unsupportedVariables = [
      ...findUnknownCampaignVariables(subject),
      ...findUnknownCampaignVariables(message),
    ];
    if (unsupportedVariables.length) {
      return NextResponse.json({
        error: `Unsupported campaign variable${unsupportedVariables.length === 1 ? '' : 's'}: ${Array.from(new Set(unsupportedVariables)).join(', ')}.`,
      }, { status: 400 });
    }

    const audience = await getAudience(channel, audienceMode, sessionId, selectedStudentIds);
    if (audience.error) {
      return NextResponse.json({ error: audience.error }, { status: 400 });
    }
    if (!audience.students.length) {
      return NextResponse.json({ error: 'There are no active students in this audience.' }, { status: 400 });
    }
    const personalizedMessages = audience.students.map((student) => personalizeCampaignText(message, student));
    const messageLimit = channel === 'sms' ? 1500 : 10000;
    if (personalizedMessages.some((text) => !text.trim() || text.length > messageLimit)) {
      return NextResponse.json({
        error: channel === 'sms'
          ? 'The personalized SMS must contain 1 to 1,500 characters for every student in the audience.'
          : 'The personalized newsletter must contain 1 to 10,000 characters for every student in the audience.',
      }, { status: 400 });
    }
    const personalizedSubjects = audience.students.map((student) => personalizeCampaignText(subject, student));
    if (channel === 'newsletter' && personalizedSubjects.some((text) => !text.trim() || text.length > 160)) {
      return NextResponse.json({
        error: 'The personalized newsletter subject must contain 1 to 160 characters for every student in the audience.',
      }, { status: 400 });
    }

    const sessionName = audience.sessions.find((session) => session.id === sessionId)?.name;
    const audienceName = audienceMode === 'session'
      ? sessionName
      : audienceMode === 'selected'
        ? 'Selected students'
        : 'All active students';
    const deliveries = await sendStudentNotifications(audience.students, (student) => ({
      type: channel === 'newsletter' ? 'academy_newsletter' : 'academy_sms_campaign',
      subject: channel === 'newsletter'
        ? personalizeCampaignText(subject, student)
        : 'MITA Academy SMS campaign',
      message: personalizeCampaignText(message, student),
      emailMessage: personalizeCampaignText(message, student),
      smsMessage: personalizeCampaignText(message, student),
      channels: [channel === 'newsletter' ? 'email' : 'sms'],
      metadata: {
        audience: audienceMode === 'session'
          ? `session:${sessionId}`
          : audienceMode === 'selected'
            ? 'selected_students'
            : 'all_active_students',
      },
    }), {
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
      audience: audienceName,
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
