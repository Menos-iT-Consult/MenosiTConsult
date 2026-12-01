const test = require('node:test');
const assert = require('node:assert/strict');
const { selectActiveStudents } = require('../lib/academy-campaign-audience');

const activeStudents = [
  { id: 'student-1', firstName: 'Ama', status: 'active' },
  { id: 'student-2', firstName: 'Kojo', status: 'active' },
];

test('campaign audience resolves selected active students in requested order', () => {
  assert.deepEqual(selectActiveStudents(activeStudents, ['student-2', 'student-1']), {
    students: [activeStudents[1], activeStudents[0]],
  });
});

test('campaign audience rejects empty, duplicate, malformed, and inactive student selections', () => {
  assert.match(selectActiveStudents(activeStudents, []).error, /at least one/);
  assert.match(selectActiveStudents(activeStudents, ['student-1', 'student-1']).error, /invalid/);
  assert.match(selectActiveStudents(activeStudents, ['student-1', 42]).error, /invalid/);
  assert.match(selectActiveStudents(activeStudents, ['student-3']).error, /no longer active/);
});
