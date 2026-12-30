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
const { isInternHostname, getInternSiteUrl } = require('../lib/intern-site-url');
const { isRecruiterHostname, getRecruiterSiteUrl } = require('../lib/recruiter-site-url');
const { isAdminHostname, getAdminSiteUrl } = require('../lib/admin-site-url');
const {
  validateStaffAnnouncement,
  validateStaffCalendarEvent,
  validateStaffDocument,
  validateStaffFeedback,
  validateStaffFile,
  validateStaffGoal,
  validateStaffKnowledgeArticle,
  validateStaffLeaveRequest,
  validateStaffPoll,
  validateStaffProfile,
  validateStaffRequest,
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
      dependencyId: '',
      recurrence: '',
      templateId: '',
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
  assert.equal(validateStaffTask({
    staffId: 'staff-1',
    title: 'Recurring review',
    description: 'Review the report each week.',
    dependencyId: 'task-1',
    recurrence: 'weekly',
  }).task.recurrence, 'weekly');
  assert.match(validateStaffTask({
    staffId: 'staff-1',
    title: 'Invalid recurrence',
    description: 'Use a supported interval.',
    recurrence: 'daily',
  }).error, /recurrence/);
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
  assert.deepEqual(validateStaffProfile({ name: 'Ama', skills: [' UX ', 'UX', 'Research'] }).profile.skills, ['UX', 'Research']);
  assert.match(validateStaffProfile({ name: 'Ama', skills: 'UX' }).error, /list/);
  assert.match(validateStaffProfile({ name: 'Ama', skills: Array.from({ length: 21 }, (_, index) => `Skill ${index}`) }).error, /up to 20 skills/);
  assert.equal(validateStaffDocument({ title: 'Policy', category: 'HR' }).document.category, 'HR');
  assert.match(validateStaffFile('report.exe', 'application/octet-stream', 100).error, /Use a PDF/);
  assert.equal(validateStaffFile('report.pdf', 'application/pdf', 100).file.name, 'report.pdf');
  assert.match(validateStaffFile('large.pdf', 'application/pdf', 4 * 1024 * 1024).error, /3 MB/);
});

test('staff portal additions validate article, approval, goal, poll, and feedback input', () => {
  assert.equal(validateStaffKnowledgeArticle({ title: 'Guide', content: 'Steps', published: false }).article.published, false);
  assert.match(validateStaffKnowledgeArticle({ title: 'Guide', content: '' }).error, /content/);
  assert.equal(validateStaffRequest({ requestType: 'expense', title: 'Taxi', details: 'Airport trip', amount: '25', currency: 'GHS' }).request.amount, 25);
  assert.match(validateStaffRequest({ requestType: 'expense', title: 'Taxi', details: 'Airport trip', amount: '0' }).error, /amount/);
  assert.equal(validateStaffGoal({ title: 'Learn SQL', dueDate: '2027-05-01' }).goal.title, 'Learn SQL');
  assert.match(validateStaffPoll({ question: 'Choose', options: ['A', 'a'] }).error, /unique/);
  assert.equal(validateStaffPoll({ question: 'Choose', options: ['A', 'B'] }).poll.options.length, 2);
  assert.match(validateStaffFeedback({ message: 'Thanks' }, 'kudos').error, /staff member/);
  assert.equal(validateStaffFeedback({ message: 'Thanks', recipientId: 'staff-1' }, 'kudos').feedback.recipientId, 'staff-1');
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

test('intern host routing recognizes its production domain and local development host', () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousInternUrl = process.env.INTERN_SITE_URL;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.INTERN_SITE_URL;
    assert.equal(isInternHostname('intern.menositconsult.com'), true);
    assert.equal(isInternHostname('staff.menositconsult.com'), false);
    process.env.NODE_ENV = 'development';
    assert.equal(isInternHostname('intern.localhost:3000'), true);
    assert.equal(isInternHostname('staff.localhost:3000'), false);
    assert.equal(getInternSiteUrl({ url: 'http://localhost:3000/admin' }), 'http://intern.localhost:3000');
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousInternUrl === undefined) delete process.env.INTERN_SITE_URL;
    else process.env.INTERN_SITE_URL = previousInternUrl;
  }
});

test('recruiter host routing recognizes its production domain and local development host', () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousRecruiterUrl = process.env.RECRUITER_SITE_URL;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.RECRUITER_SITE_URL;
    assert.equal(isRecruiterHostname('recruiter.menositconsult.com'), true);
    assert.equal(isRecruiterHostname('staff.menositconsult.com'), false);
    process.env.NODE_ENV = 'development';
    assert.equal(isRecruiterHostname('recruiter.localhost:3000'), true);
    assert.equal(isRecruiterHostname('intern.localhost:3000'), false);
    assert.equal(getRecruiterSiteUrl({ url: 'http://localhost:3000/admin' }), 'http://recruiter.localhost:3000');
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousRecruiterUrl === undefined) delete process.env.RECRUITER_SITE_URL;
    else process.env.RECRUITER_SITE_URL = previousRecruiterUrl;
  }
});

test('recruiter host routing remains tied to its canonical hostname when an alternate site URL is configured', () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousRecruiterUrl = process.env.RECRUITER_SITE_URL;
  try {
    process.env.NODE_ENV = 'production';
    process.env.RECRUITER_SITE_URL = 'https://example.test';
    assert.equal(isRecruiterHostname('recruiter.menositconsult.com'), true);
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousRecruiterUrl === undefined) delete process.env.RECRUITER_SITE_URL;
    else process.env.RECRUITER_SITE_URL = previousRecruiterUrl;
  }
});

test('admin host routing recognizes its canonical and local development hosts', () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousAdminUrl = process.env.ADMIN_SITE_URL;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.ADMIN_SITE_URL;
    assert.equal(isAdminHostname('admin.menositconsult.com'), true);
    assert.equal(isAdminHostname('recruiter.menositconsult.com'), false);
    process.env.NODE_ENV = 'development';
    assert.equal(isAdminHostname('admin.localhost:3000'), true);
    assert.equal(getAdminSiteUrl({ url: 'http://localhost:3000/admin' }), 'http://admin.localhost:3000');
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousAdminUrl === undefined) delete process.env.ADMIN_SITE_URL;
    else process.env.ADMIN_SITE_URL = previousAdminUrl;
  }
});
