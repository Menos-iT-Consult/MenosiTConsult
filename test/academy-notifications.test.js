const test = require('node:test');
const assert = require('node:assert/strict');
const {
  sendStudentNotification,
  sendStudentNotifications,
  summarizeStudentNotifications,
} = require('../lib/academy-notifications');
const { sendAcademyNotificationEmail } = require('../backend/mailer');

test('attempts and logs both channels when one notification provider fails', async () => {
  const logEntries = [];
  const portalNotifications = [];
  const student = { id: 'student-1', email: 'learner@example.test', phone: '0241234567' };
  const result = await sendStudentNotification(student, {
    type: 'test_event',
    subject: 'Test',
    message: 'A short Academy notification.',
  }, {
    emailSender: async ({ to, subject, message }) => {
      assert.equal(to, student.email);
      assert.equal(subject, 'Test');
      assert.equal(message, 'A short Academy notification.');
      return { ok: true };
    },
    smsSender: async () => { throw new Error('SMS provider unavailable.'); },
    log: async (entry) => logEntries.push(entry),
    portalLog: async (entry) => portalNotifications.push(entry),
  });

  assert.deepEqual(result, {
    email: { sent: true, error: '' },
    sms: { sent: false, error: 'SMS provider unavailable.' },
  });
  assert.deepEqual(logEntries.map(({ channel, status }) => ({ channel, status }))
    .sort((left, right) => left.channel.localeCompare(right.channel)), [
    { channel: 'email', status: 'sent' },
    { channel: 'sms', status: 'failed' },
  ]);
  assert.deepEqual(portalNotifications, [{
    studentId: student.id,
    type: 'test_event',
    title: 'Test',
    message: 'A short Academy notification.',
    metadata: null,
  }]);
});

test('sends Academy notifications through the Academy SMTP transport', async () => {
  let message;
  const result = await sendAcademyNotificationEmail({
    to: 'learner@example.test',
    subject: 'Academy update',
    message: 'Your class <schedule> & grade changed.',
    transporter: {
      sendMail: async (outgoing) => { message = outgoing; },
    },
  });

  assert.deepEqual(result, { ok: true });
  assert.equal(message.to, 'learner@example.test');
  assert.equal(message.subject, 'Academy update');
  assert.equal(message.text, 'Your class <schedule> & grade changed.');
  assert.match(message.html, /MITA Academy/);
  assert.match(message.html, /academy-logo-white\.png/);
  assert.match(message.html, /Open student portal/);
  assert.match(message.html, /Your class &lt;schedule&gt; &amp; grade changed\./);
});

test('Academy tutor newsletter emails link to the instructor portal', async () => {
  let outgoing;
  const result = await sendAcademyNotificationEmail({
    to: 'tutor@example.test',
    subject: 'Tutor update',
    message: 'A new tutor newsletter.',
    audienceType: 'tutors',
    transporter: {
      sendMail: async (message) => { outgoing = message; },
    },
  });

  assert.deepEqual(result, { ok: true });
  assert.match(outgoing.html, /\/instructor\/dashboard/);
  assert.match(outgoing.html, /Open instructor portal/);
});

test('can retry one failed channel without resending the successful channel', async () => {
  const logged = [];
  const result = await sendStudentNotification({
    id: 'student-1',
    email: 'learner@example.test',
    phone: '0241234567',
  }, {
    type: 'invoice_overdue',
    subject: 'Invoice reminder',
    message: 'Your invoice is overdue.',
    metadata: { eventId: 'invoice-1:2026-03-01' },
    channels: ['sms'],
  }, {
    emailSender: async () => {
      assert.fail('The successful email channel must not be retried.');
    },
    smsSender: async () => ({ ok: true }),
    log: async (entry) => logged.push(entry),
    portalLog: async () => {},
  });

  assert.equal(result.email.skipped, true);
  assert.equal(result.sms.sent, true);
  assert.equal(logged.length, 1);
  assert.equal(logged[0].channel, 'sms');
  assert.deepEqual(logged[0].payload, { eventId: 'invoice-1:2026-03-01' });
});

test('email-only campaigns skip SMS and do not create portal notifications', async () => {
  const logged = [];
  let smsAttempted = false;
  const result = await sendStudentNotification({
    id: 'student-1',
    email: 'learner@example.test',
    phone: '0241234567',
  }, {
    type: 'academy_announcement',
    subject: 'Academy announcement',
    emailMessage: 'A new announcement is available.',
    channels: ['email'],
  }, {
    emailSender: async () => ({ ok: true }),
    smsSender: async () => { smsAttempted = true; return { ok: true }; },
    log: async (entry) => logged.push(entry),
    portalLog: null,
  });

  test('tutor campaigns send to recipient contacts without writing student-linked delivery records', async () => {
    const logEntries = [];
    const tutor = { id: 'tutor-1', name: 'Ama Mensah', email: 'ama@example.test', phone: '0241234567' };
    const result = await sendStudentNotification(tutor, {
      type: 'academy_newsletter',
      subject: 'Tutor update',
      message: 'Hello tutor.',
      channels: ['email'],
      metadata: { audienceType: 'tutors' },
    }, {
      emailSender: async ({ to }) => {
        assert.equal(to, tutor.email);
        return { ok: true };
      },
      log: async (entry) => logEntries.push(entry),
      logRecipientId: () => null,
      portalLog: null,
    });

    assert.equal(result.email.sent, true);
    assert.equal(logEntries[0].studentId, null);
    assert.deepEqual(logEntries[0].payload, { audienceType: 'tutors' });
  });

  assert.equal(result.email.sent, true);
  assert.equal(result.sms.skipped, true);
  assert.equal(smsAttempted, false);
  assert.equal(logged.length, 1);
  assert.equal(logged[0].channel, 'email');
});

test('sends per-student campaign content when given a notification factory', async () => {
  const messages = [];
  const students = [
    { id: 'student-1', firstName: 'Ama', email: 'ama@example.test' },
    { id: 'student-2', firstName: 'Kojo', email: 'kojo@example.test' },
  ];
  await sendStudentNotifications(students, (student) => ({
    type: 'academy_newsletter',
    subject: `Hello ${student.firstName}`,
    message: `Hello ${student.firstName}`,
    channels: ['email'],
  }), {
    emailSender: async ({ to, subject, message }) => {
      messages.push({ to, subject, message });
      return { ok: true };
    },
    log: async () => {},
    portalLog: null,
  });

  assert.deepEqual(messages, [
    { to: 'ama@example.test', subject: 'Hello Ama', message: 'Hello Ama' },
    { to: 'kojo@example.test', subject: 'Hello Kojo', message: 'Hello Kojo' },
  ]);
});

test('summarizes failed delivery channels explicitly', () => {
  assert.deepEqual(summarizeStudentNotifications([{
    email: { sent: true },
    sms: { sent: false },
  }]), {
    recipients: 1,
    emailSent: 1,
    smsSent: 0,
    emailFailed: 0,
    smsFailed: 1,
    emailSkipped: 0,
    smsSkipped: 0,
  });
  assert.deepEqual(summarizeStudentNotifications([{
    email: { sent: true, skipped: false },
    sms: { sent: false, skipped: true },
  }]), {
    recipients: 1,
    emailSent: 1,
    smsSent: 0,
    emailFailed: 0,
    smsFailed: 0,
    emailSkipped: 0,
    smsSkipped: 1,
  });
});
