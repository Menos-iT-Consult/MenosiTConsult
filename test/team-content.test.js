const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeTeamMember } = require('../lib/team-content');

test('requires a name and role before a team profile can be saved', () => {
  const { errors } = normalizeTeamMember({});

  assert.deepEqual(errors, ['Name is required.', 'Role or title is required.']);
});

test('normalizes profile fields and bounds user-controlled display values', () => {
  const { member, errors } = normalizeTeamMember({
    name: '  Ada Lovelace  ',
    role: ' Engineer ',
    bio: '  Builds systems. ',
    hue: 900,
    sortOrder: -4,
    tags: [' Systems ', '', 'Research'],
    image: 'javascript:alert(1)',
    status: 'invalid',
  });

  assert.deepEqual(errors, []);
  assert.equal(member.name, 'Ada Lovelace');
  assert.equal(member.role, 'Engineer');
  assert.equal(member.bio, 'Builds systems.');
  assert.equal(member.initials, 'AL');
  assert.equal(member.hue, 359);
  assert.equal(member.sortOrder, 0);
  assert.deepEqual(member.tags, ['Systems', 'Research']);
  assert.equal(member.image, '');
  assert.equal(member.status, 'published');
});

test('preserves editable values when an update omits optional fields', () => {
  const existing = {
    name: 'Ada Lovelace',
    role: 'Engineer',
    bio: 'Builds systems.',
    initials: 'AL',
    hue: 120,
    tags: ['Research'],
    image: '/api/images/img-1',
    sortOrder: 2,
    status: 'draft',
  };
  const { member } = normalizeTeamMember({ name: 'Ada Byron', role: 'Lead Engineer' }, existing);

  assert.equal(member.name, 'Ada Byron');
  assert.equal(member.role, 'Lead Engineer');
  assert.equal(member.image, existing.image);
  assert.deepEqual(member.tags, existing.tags);
  assert.equal(member.status, 'draft');
});
