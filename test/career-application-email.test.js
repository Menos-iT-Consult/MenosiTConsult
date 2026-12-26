const test = require('node:test');
const assert = require('node:assert/strict');
const { sendCareerApplicationConfirmation } = require('../backend/mailer');

test('sends an applicant a role-specific confirmation email', async () => {
  let outgoing;
  const result = await sendCareerApplicationConfirmation(
    {
      name: 'Ama Mensah',
      email: 'ama@example.test',
      postingTitle: 'IT Support Intern',
    },
    {
      sendMail: async (message) => {
        outgoing = message;
      },
    }
  );

  assert.deepEqual(result, { configured: true, ok: true, error: '' });
  assert.equal(outgoing.to, 'ama@example.test');
  assert.match(outgoing.subject, /IT Support Intern/);
  assert.match(outgoing.text, /Hello Ama/);
  assert.match(outgoing.text, /We have received your application/);
  assert.match(outgoing.html, /IT Support Intern/);
  assert.match(outgoing.text, /not an offer of employment or internship/);
});

test('escapes applicant-provided role title and reports delivery failures', async () => {
  let outgoing;
  const result = await sendCareerApplicationConfirmation(
    {
      name: 'Ama\nMensah',
      email: 'ama@example.test',
      postingTitle: '<Support> Intern\r\nBcc: other@example.test',
    },
    {
      sendMail: async (message) => {
        outgoing = message;
        throw new Error('SMTP unavailable');
      },
    }
  );

  assert.equal(result.configured, true);
  assert.equal(result.ok, false);
  assert.equal(result.error, 'SMTP unavailable');
  assert.match(outgoing.subject, /<Support> Intern Bcc: other@example\.test/);
  assert.match(outgoing.html, /&lt;Support&gt; Intern Bcc: other@example\.test/);
  assert.doesNotMatch(outgoing.html, /<Support>/);
});

test('reports when SMTP is not configured', async () => {
  assert.deepEqual(
    await sendCareerApplicationConfirmation(
      { name: 'Ama Mensah', email: 'ama@example.test', postingTitle: 'IT Support Intern' },
      null
    ),
    { configured: false, ok: false, error: 'SMTP not configured' }
  );
});
