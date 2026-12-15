const test = require('node:test');
const assert = require('node:assert/strict');
const { buildDefaultPasswordResetNotification } = require('../lib/academy-password-reset');

test('default password reset notification explains Student ID and forced password change', () => {
  const notification = buildDefaultPasswordResetNotification({
    firstName: 'Ama',
    studentId: 'MITA/NET-2026-0001',
  }, 'https://academy.example.test/student');

  assert.equal(notification.type, 'password_reset_to_default');
  assert.match(notification.emailMessage, /Temporary password: MITA\/NET-2026-0001/);
  assert.match(notification.emailMessage, /change your password immediately/i);
  assert.match(notification.smsMessage, /Student ID is MITA\/NET-2026-0001/);
  assert.match(notification.smsMessage, /change it immediately/i);
});

test('default password reset notification rejects students without an ID', () => {
  assert.throws(
    () => buildDefaultPasswordResetNotification({ firstName: 'Ama' }, 'https://academy.example.test/student'),
    /does not have a Student ID/
  );
});
