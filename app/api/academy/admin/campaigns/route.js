import { NextResponse } from 'next/server';

const academy = require('../../../../../backend/academy-db');
const staffAuth = require('../../../../../lib/academy-staff');
const {
  sendStudentNotifications,
  summarizeStudentNotifications,
} = require('../../../../../lib/academy-notifications');
const { selectActiveRecipients } = require('../../../../../lib/academy-campaign-audience');
const {
  findUnknownCampaignVariables,
  personalizeCampaignText,
} = require('../../../../../lib/academy-campaign-variables');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');

const CHANNELS = new Set(['newsletter', 'sms']);
const AUDIENCE_MODES = new Set(['all', 'selected', 'session']);
const AUDIENCE_TYPES = new Set(['students', 'tutors']);

async function getAudience(channel, audienceType, audienceMode, sessionId, selectedRecipientIds) {
  if (!AUDIENCE_TYPES.has(audienceType)) {
    return { error: 'Choose students or tutors for the campaign audience.' };
  }
  if (!AUDIENCE_MODES.has(audienceMode)) {
    return { error: 'Choose all recipients, selected recipients, or a session.' };
  }
  if (audienceType === 'tutors' && audienceMode === 'session') {
    return { error: 'Tutor campaigns can include all active tutors or selected tutors.' };
  }
  if (audienceMode === 'session' && (channel !== 'sms' || audienceType !== 'students')) {
    return { error: 'Session audiences are available for student SMS campaigns only.' };
  }

  const sessions = channel === 'sms' ? await academy.listSessions() : [];
  if (audienceMode === 'session') {
    if (!sessionId || !sessions.some((session) => session.id === sessionId)) {
      return { error: 'The selected session was not found.' };
    }
    return {
      people: await academy.listStudentsForSession(sessionId),
      sessions,
    };
  }

  const activePeople = audienceType === 'tutors'
    ? (await academy.listStaff()).filter((member) => member.role === 'instructor' && member.status === 'active')
    : await academy.listStudents({ status: 'active' });
  if (audienceMode === 'selected') {
    if (selectedRecipientIds == null) {
      return { people: [], activePeople, sessions };
    }
    const selection = selectActiveRecipients(activePeople, selectedRecipientIds, audienceType === 'tutors' ? 'tutor' : 'student');
    if (selection.error) return selection;
    return { people: selection.recipients, activePeople, sessions };
  }

  return { people: activePeople, activePeople, sessions };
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
    const audienceType = search.get('audienceType') || 'students';
    const sessionId = search.get('sessionId') || '';
    const audienceMode = search.get('audienceMode') || (sessionId ? 'session' : 'all');
    if (!validChannel(channel)) {
      return NextResponse.json({ error: 'Choose a newsletter or SMS campaign.' }, { status: 400 });
    }

    if (!AUDIENCE_TYPES.has(audienceType) ||
        (audienceMode === 'session' && (channel !== 'sms' || audienceType !== 'students'))) {
      return NextResponse.json({ error: 'Choose a valid campaign audience.' }, { status: 400 });
    }
    const audience = audienceMode === 'session' && !sessionId
      ? { people: [], sessions: await academy.listSessions() }
      : await getAudience(channel, audienceType, audienceMode, sessionId);
    if (audience.error) {
      return NextResponse.json({ error: audience.error }, { status: 400 });
    }
    return NextResponse.json({
      recipients: audience.people.length,
      sessions: audience.sessions,
      people: (audience.activePeople || []).map((person) => ({
        id: person.id,
        studentId: person.studentId || '',
        name: person.name || [person.firstName, person.middleName, person.lastName].filter(Boolean).join(' '),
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
    const audienceType = String(body.audienceType || 'students');
    const sessionId = String(body.sessionId || '').trim();
    const audienceMode = String(body.audienceMode || (sessionId ? 'session' : 'all'));
    const selectedRecipientIds = body.selectedRecipientIds ?? body.selectedStudentIds;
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

    const audience = await getAudience(channel, audienceType, audienceMode, sessionId, selectedRecipientIds);
    if (audience.error) {
      return NextResponse.json({ error: audience.error }, { status: 400 });
    }
    if (!audience.people.length) {
      return NextResponse.json({ error: `There are no active ${audienceType} in this audience.` }, { status: 400 });
    }
    const recipientLabel = audienceType === 'tutors' ? 'tutor' : 'student';
    const personalizedMessages = audience.people.map((person) => personalizeCampaignText(message, person));
    const messageLimit = channel === 'sms' ? 1500 : 10000;
    if (personalizedMessages.some((text) => !text.trim() || text.length > messageLimit)) {
      return NextResponse.json({
        error: channel === 'sms'
          ? `The personalized SMS must contain 1 to 1,500 characters for every ${recipientLabel} in the audience.`
          : `The personalized newsletter must contain 1 to 10,000 characters for every ${recipientLabel} in the audience.`,
      }, { status: 400 });
    }
    const personalizedSubjects = audience.people.map((person) => personalizeCampaignText(subject, person));
    if (channel === 'newsletter' && personalizedSubjects.some((text) => !text.trim() || text.length > 160)) {
      return NextResponse.json({
        error: `The personalized newsletter subject must contain 1 to 160 characters for every ${recipientLabel} in the audience.`,
      }, { status: 400 });
    }

    const sessionName = audience.sessions.find((session) => session.id === sessionId)?.name;
    const audienceName = audienceMode === 'session'
      ? sessionName
      : audienceMode === 'selected'
        ? `Selected ${audienceType}`
        : `All active ${audienceType}`;
    const deliveries = await sendStudentNotifications(audience.people, (person) => ({
      type: channel === 'newsletter' ? 'academy_newsletter' : 'academy_sms_campaign',
      subject: channel === 'newsletter'
        ? personalizeCampaignText(subject, person)
        : 'MITA Academy SMS campaign',
      message: personalizeCampaignText(message, person),
      emailMessage: personalizeCampaignText(message, person),
      smsMessage: personalizeCampaignText(message, person),
      channels: [channel === 'newsletter' ? 'email' : 'sms'],
      metadata: {
        audienceType,
        audience: audienceMode === 'session'
          ? `session:${sessionId}`
          : audienceMode === 'selected'
            ? `selected_${audienceType}`
            : `all_active_${audienceType}`,
      },
    }), {
      portalLog: null,
      logRecipientId: audienceType === 'tutors' ? () => null : (person) => person.id,
    });
    const deliveryChannel = channel === 'newsletter' ? 'email' : 'sms';
    const failures = deliveries.flatMap((delivery, index) => {
      const result = delivery[deliveryChannel];
      if (result.sent) return [];
      const person = audience.people[index];
      const name = person.name || `${person.firstName || ''} ${person.lastName || ''}`.trim();
      return [{ recipient: name || person.studentId || (audienceType === 'tutors' ? 'Tutor' : 'Student'), error: result.error }];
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
