const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createAndSendStaffNotifications,
  deliverPendingStaffNotificationEmails,
} = require('../lib/staff-notification-delivery');

test('notification delivery records per-email outcomes and counts failures', async () => {
  const outcomes = [];
  const db = {
    async createStaffNotifications(notifications) {
      return notifications.map((notification, index) => ({
        ...notification,
        id: `notification-${index}`,
        email: `${index}@example.com`,
        name: `Staff ${index}`,
      }));
    },
    async claimStaffNotificationEmailsByIds(ids) {
      return ids.map((id, index) => ({
        id,
        email: `${index}@example.com`,
        name: `Staff ${index}`,
        title: 'Task assigned',
        body: '',
      }));
    },
    async setStaffNotificationEmailResult(id, sent, error) {
      outcomes.push({ id, sent, error });
    },
  };
  const mailer = {
    async sendStaffPortalNotificationEmail({ to }) {
      return to.startsWith('0@')
        ? { ok: true, error: '' }
        : { ok: false, error: 'SMTP unavailable' };
    },
  };

  const result = await createAndSendStaffNotifications({
    db,
    mailer,
    portalUrl: 'https://staff.example.com/staff/portal',
    notifications: [{ title: 'Task assigned' }, { title: 'New comment' }],
  });

  assert.deepEqual(result, {
    notificationsCreated: 2,
    emailsSent: 1,
    emailErrors: 1,
  });
  assert.deepEqual(outcomes, [
    { id: 'notification-0', sent: true, error: '' },
    { id: 'notification-1', sent: false, error: 'SMTP unavailable' },
  ]);
});

test('pending notification delivery forwards the retry limit', async () => {
  let claimedLimit = 0;
  let resultRecorded = false;
  const db = {
    async claimPendingStaffNotificationEmails(limit) {
      claimedLimit = limit;
      return [{
        id: 'retry-notification',
        email: 'staff@example.com',
        name: 'Staff Member',
        title: 'Task reminder',
        body: 'Review your task.',
      }];
    },
    async setStaffNotificationEmailResult(id, sent) {
      resultRecorded = id === 'retry-notification' && sent;
    },
  };
  const mailer = {
    async sendStaffPortalNotificationEmail() {
      return { ok: true, error: '' };
    },
  };

  const result = await deliverPendingStaffNotificationEmails({
    db,
    mailer,
    portalUrl: 'https://staff.example.com/staff/portal',
    limit: 25,
  });

  assert.equal(claimedLimit, 25);
  assert.equal(result.emailsSent, 1);
  assert.equal(resultRecorded, true);
});
