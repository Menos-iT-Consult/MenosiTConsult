const test = require('node:test');
const assert = require('node:assert/strict');
const {
  INVITATION_LIFETIME_MS,
  createStaffInvitationToken,
  hashStaffInvitationToken,
  isStaffTaskStatus,
  validateStaffAccount,
  validateStaffTask,
} = require('../lib/staff-portal');
const { isStaffHostname, getStaffSiteUrl } = require('../lib/staff-site-url');

test('staff invitation tokens are random, hashed, and expire after seven days', () => {
  const now = new Date('2026-12-26T00:00:00.000Z');
  const first = createStaffInvitationToken(now);
  const second = createStaffInvitationToken(now);
  assert.notEqual(first.token, second.token);
  assert.equal(first.tokenHash, hashStaffInvitationToken(first.token));
  assert.equal(first.expiresAt, new Date(now.getTime() + INVITATION_LIFETIME_MS).toISOString());
  assert.equal(hashStaffInvitationToken('not-a-token'), null);
});

test('staff account invitations normalize and validate identity fields', () => {
  assert.deepEqual(validateStaffAccount({ name: '  Ama Mensah ', email: ' AMA@example.test ' }), {
    account: { name: 'Ama Mensah', email: 'ama@example.test' },
  });
  assert.match(validateStaffAccount({ name: '', email: 'bad' }).error, /name/);
  assert.match(validateStaffAccount({ name: 'Ama', email: 'bad' }).error, /email/);
});

test('staff task validation requires an active assignee, bounded content, and valid due date', () => {
  assert.deepEqual(validateStaffTask({
    staffId: 'staff-1',
    title: 'Review proposal',
    description: 'Prepare feedback on the proposal.',
    dueDate: '2027-01-31',
  }), {
    task: {
      staffId: 'staff-1',
      title: 'Review proposal',
      description: 'Prepare feedback on the proposal.',
      dueDate: '2027-01-31',
    },
  });
  assert.match(validateStaffTask({ staffId: '', title: '', description: '' }).error, /staff member/);
  assert.match(validateStaffTask({
    staffId: 'staff-1',
    title: 'Review proposal',
    description: 'Prepare feedback.',
    dueDate: '2027-02-31',
  }).error, /valid task due date/);
  assert.equal(isStaffTaskStatus('in_progress'), true);
  assert.equal(isStaffTaskStatus('cancelled'), false);
});

test('staff host routing recognizes its production domain and local development hosts', () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousStaffUrl = process.env.STAFF_SITE_URL;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.STAFF_SITE_URL;
    assert.equal(isStaffHostname('staff.menositconsult.com'), true);
    assert.equal(isStaffHostname('menositconsult.com'), false);
    assert.equal(getStaffSiteUrl(), 'https://staff.menositconsult.com');
    process.env.NODE_ENV = 'development';
    assert.equal(isStaffHostname('staff.localhost:3000'), true);
    assert.equal(isStaffHostname('localhost:3000'), false);
    assert.equal(getStaffSiteUrl({ url: 'http://localhost:3000/admin' }), 'http://staff.localhost:3000');
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousStaffUrl === undefined) delete process.env.STAFF_SITE_URL;
    else process.env.STAFF_SITE_URL = previousStaffUrl;
  }
});
