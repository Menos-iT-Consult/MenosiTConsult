const test = require('node:test');
const assert = require('node:assert/strict');
const ensureAcademySchema = require('../backend/academy-schema');
const {
  CA_MAX_SCORE,
  EXAM_MAX_SCORE,
  isValidGradeComponents,
  calculateGradeTotal,
} = require('../lib/academy-grades');

test('grade components enforce CA 0–30 and exam 0–70', () => {
  assert.equal(CA_MAX_SCORE, 30);
  assert.equal(EXAM_MAX_SCORE, 70);
  assert.equal(isValidGradeComponents(0, 0), true);
  assert.equal(isValidGradeComponents(30, 70), true);
  assert.equal(isValidGradeComponents(30.5, 70), false);
  assert.equal(isValidGradeComponents(30, 70.5), false);
  assert.equal(isValidGradeComponents(-0.5, 70), false);
  assert.equal(isValidGradeComponents(30, Number.NaN), false);
});

test('grade total adds CA and exam component marks', () => {
  assert.equal(calculateGradeTotal(24, 56), 80);
  assert.equal(calculateGradeTotal(30, 70), 100);
  assert.equal(calculateGradeTotal(null, 56), 56);
});

test('Academy schema migrates existing grade components only once', async () => {
  const queries = [];
  await ensureAcademySchema(async (query) => queries.push(query));
  const migration = queries.find((query) => query.includes('academy_grade_components_migration'));

  assert.ok(migration);
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(migration, /ca = ca \* 0\.30/);
  assert.match(migration, /exam = exam \* 0\.70/);
  assert.match(migration, /grade_components_v2_migrated/);
});
