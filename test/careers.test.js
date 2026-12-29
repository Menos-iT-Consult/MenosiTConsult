const test = require('node:test');
const assert = require('node:assert/strict');
const {
  APPLICATION_STATUSES,
  CAREER_STATUSES,
  CAREER_TYPES,
  MAX_RESUME_BYTES,
  isCareerApplicationStatus,
  normalizeCareerPosting,
  validateCareerApplication,
  validateCareerResume,
} = require('../lib/careers');

test('career posting validation accepts jobs and internships and bounds public content', () => {
  const result = normalizeCareerPosting({
    title: 'IT Support Intern',
    type: 'internship',
    location: 'Agona, Ghana',
    employmentType: 'Internship',
    summary: 'Support day-to-day IT work.',
    description: 'Work with the team.',
    requirements: 'Curious and willing to learn.',
    deadline: '2027-01-31',
    status: 'published',
  });

  assert.equal(result.error, undefined);
  assert.equal(result.posting.type, 'internship');
  assert.equal(normalizeCareerPosting({ title: 'Invalid', type: 'contract' }).error, 'Choose either a job or internship posting.');
  assert.match(normalizeCareerPosting({
    title: 'Developer',
    type: 'job',
    location: 'Remote',
    employmentType: 'Full-time',
    summary: 'A role.',
    description: 'Details.',
    deadline: '2027-99-99',
  }).error, /valid application deadline/);
  assert.ok(CAREER_STATUSES.has('closed'));
  assert.ok(CAREER_TYPES.has('job'));
});

test('career applications require valid contact information and privacy consent', () => {
  const result = validateCareerApplication({
    postingId: 'career-1',
    name: 'Ama Mensah',
    email: 'AMA@example.test',
    phone: '024 123 4567',
    coverLetter: 'I would like to apply.',
    consent: true,
  });
  assert.equal(result.error, undefined);
  assert.equal(result.application.email, 'ama@example.test');
  assert.equal(validateCareerApplication({ ...result.application, consent: false }).error, 'Please confirm the privacy notice before submitting.');
  assert.match(validateCareerApplication({ ...result.application, email: 'not-an-email' }).error, /valid email/);
  assert.ok(isCareerApplicationStatus('shortlisted'));
  assert.ok(isCareerApplicationStatus('passed'));
  assert.ok(isCareerApplicationStatus('failed'));
  assert.ok(!isCareerApplicationStatus('hired'));
  assert.deepEqual(APPLICATION_STATUSES.has('new'), true);
});

test('optional career resumes accept signed PDF and DOCX headers only', () => {
  assert.deepEqual(validateCareerResume('resume.pdf', Buffer.from('%PDF-1.7 data')), {
    filename: 'resume.pdf',
    contentType: 'application/pdf',
  });
  assert.deepEqual(validateCareerResume('portfolio.docx', Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00])), {
    filename: 'portfolio.docx',
    contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  assert.match(validateCareerResume('resume.pdf', Buffer.from('not a pdf')).error, /contents do not match/);
  assert.match(validateCareerResume('resume.exe', Buffer.from([0x50, 0x4b, 0x03, 0x04])).error, /PDF or DOCX/);
  assert.match(validateCareerResume('large.pdf', Buffer.alloc(MAX_RESUME_BYTES + 1, 0x25)).error, /4 MB or smaller/);
});
