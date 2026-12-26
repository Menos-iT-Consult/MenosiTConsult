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
const {
  validateStaffAnnouncement,
  validateStaffCalendarEvent,
  validateStaffDocument,
  validateStaffFile,
  validateStaffLeaveRequest,
  validateStaffProfile,
  validateStaffTeam,
} = require('../lib/staff-portal-tools');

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

test('staff task validation accepts exactly one staff or team assignee and bounds content and due dates', () => {
  assert.deepEqual(validateStaffTask({
    staffId: 'staff-1',
    teamId: '',
    ownerStaffId: '',
    title: 'Review proposal',
    description: 'Prepare feedback on the proposal.',
    category: 'General',
    priority: 'normal',
    dueDate: '2027-01-31',
  }), {
    task: {
      staffId: 'staff-1',
      teamId: '',
      ownerStaffId: '',
      title: 'Review proposal',
      description: 'Prepare feedback on the proposal.',
      category: 'General',
      priority: 'normal',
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
  assert.match(validateStaffTask({
    staffId: 'staff-1',
    teamId: 'team-1',
    title: 'Duplicate assignee',
    description: 'Choose only one assignee.',
  }).error, /one staff member or one team/);
  assert.equal(validateStaffTask({
    staffId: '',
    teamId: 'team-1',
    ownerStaffId: 'staff-1',
    title: 'Team check',
    description: 'Validate assignment to a team.',
  }).task.teamId, 'team-1');
  assert.match(validateStaffTask({
    teamId: 'team-1',
    title: 'Team check',
    description: 'Choose the accountable team lead.',
  }).error, /task lead/);
  assert.match(validateStaffTask({
    staffId: 'staff-1',
    title: 'Bad priority',
    description: 'Priority is validated.',
    priority: 'urgent',
  }).error, /priority/);
});

test('staff teams require a name and deduplicate valid members', () => {
  assert.deepEqual(validateStaffTeam({
    name: '  Support ',
    memberIds: ['staff-1', 'staff-1', 'staff-2'],
  }).team, {
    name: 'Support',
    description: '',
    memberIds: ['staff-1', 'staff-2'],
  });
  assert.match(validateStaffTeam({ name: '' }).error, /team name/);
});

test('staff announcements, leave, events, profiles, and files validate bounds', () => {
  assert.equal(validateStaffAnnouncement({ title: 'Notice', body: 'Office closes Friday', published: true }).announcement.published, true);
  assert.match(validateStaffLeaveRequest({
    startDate: '2027-03-10',
    endDate: '2027-03-08',
    reason: 'Personal leave',
  }).error, /valid leave/);
  assert.match(validateStaffCalendarEvent({
    title: 'Team meeting',
    startDate: '2027-02-30',
  }).error, /valid event dates/);
  assert.match(validateStaffProfile({ name: '', phone: '' }).error, /name/);
  assert.equal(validateStaffDocument({ title: 'Policy', category: 'HR' }).document.category, 'HR');
  assert.match(validateStaffFile('report.exe', 'application/octet-stream', 100).error, /Use a PDF/);
  assert.equal(validateStaffFile('report.pdf', 'application/pdf', 100).file.name, 'report.pdf');
  assert.match(validateStaffFile('large.pdf', 'application/pdf', 4 * 1024 * 1024).error, /3 MB/);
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
